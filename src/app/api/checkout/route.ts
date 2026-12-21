import { normaliseFileType } from "@/lib/file-types";
import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { sql, getBook, type Book, type Order, type OrderItem } from "@/lib/db";
import { computeTotals } from "@/lib/money";
import { partFileName } from "@/lib/bundles";
import { bundleParts } from "@/lib/bundle-data";
import { checkoutConfiguration, createMagicOrder, createPaymentLink, PaymentLinkCreationRejected } from "@/lib/razorpay";
import { STORE } from "@/lib/store";
import { isExternalFileUrl } from "@/lib/file-hosts";
import { fulfilOrder } from "@/lib/fulfil";
import { isSaleable } from "@/lib/catalogue";
import { canAccessOrder, getReader, grantGuestOrder, checkOrigin } from "@/lib/reader-auth";
import { validateEmail, validatePhone, validateName } from "@/lib/validate";
import { env, flag } from "@/lib/env";
import { readLimitedBody, PublishingError } from "@/lib/submissions";
import { normaliseCode, priceCart } from "@/lib/offers";
import { cartLineContext, cartLines, customerHistory, loadOffers } from "@/lib/offer-data";
import { getGstConfig } from "@/lib/site-settings";
import { calculateGstForLines, productGstMode, productGstRate } from "@/lib/gst";

export const runtime = "nodejs";
type CheckoutOrder = Order & { checkout_hash: string; payment_url: string | null; is_dev: boolean };
const reply = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  let configuration: ReturnType<typeof checkoutConfiguration>;
  try { configuration = checkoutConfiguration(); } catch { return reply("Checkout is not available.", 503); }
  if (!checkOrigin(req)) return reply("Invalid origin.", 403);
  let body: Record<string, unknown>;
  try {
    const raw = new TextDecoder().decode(await readLimitedBody(req, 16384));
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return reply("Bad request.", 400);
    body = value;
  } catch (error) {
    if (error instanceof PublishingError && error.status === 413) return reply("Request too large.", 413);
    return reply("Bad request.", 400);
  }
  const headerKey = req.headers.get("idempotency-key");
  const bodyKey = body.idempotencyKey;
  if (headerKey && bodyKey && headerKey !== bodyKey) return reply("Conflicting idempotency keys.", 400);
  const key = headerKey || bodyKey;
  if (typeof key !== "string" || !/^[A-Za-z0-9_-]{16,128}$/.test(key)) return reply("A valid idempotency key is required.", 400);
  const slugs = body.slugs === undefined ? [body.slug] : body.slugs;
  if (!Array.isArray(slugs) || slugs.length < 1 || slugs.length > 20 ||
      slugs.some(s => typeof s !== "string" || !/^[a-z0-9][a-z0-9_-]{0,100}$/.test(s)) ||
      new Set(slugs).size !== slugs.length || (body.slugs !== undefined && body.slug !== undefined))
    return reply("Choose between one and twenty distinct products.", 400);
  if (typeof body.name !== "string" || typeof body.email !== "string" || typeof body.phone !== "string" ||
      body.email.length > 254 || body.phone.length > 32) return reply("Invalid customer details.", 400);
  if ((body.coupon !== undefined && (typeof body.coupon !== "string" || body.coupon.length > 40)) ||
      (body.expectedTotal !== undefined && !Number.isSafeInteger(body.expectedTotal))) return reply("Bad request.", 400);
  const coupon = typeof body.coupon === "string" ? normaliseCode(body.coupon) : "";
  try {
    // Independent reads run together: each is a network round trip to the database.
    const [existing, reader] = await Promise.all([sql`select * from orders where checkout_key = ${key}` as unknown as Promise<CheckoutOrder[]>, getReader()]);
    const nameCheck = validateName(body.name);
    const emailCheck = validateEmail(reader?.email || body.email);
    const phoneCheck = validatePhone(body.phone);
    if (!nameCheck.ok) return reply(nameCheck.error, 400);
    if (!emailCheck.ok) return reply(emailCheck.error, 400);
    if (!phoneCheck.ok) return reply(phoneCheck.error, 400);
    const name = nameCheck.value, email = emailCheck.value, phone = phoneCheck.value;
    const hash = crypto.createHash("sha256").update(JSON.stringify({ slugs: [...slugs].sort(), name, email, phone, reader: reader?.id || null, ...(coupon ? { coupon } : {}),
      // The shown total is part of the request: a reused key with a new total never gets the old payment link.
      ...(body.expectedTotal !== undefined ? { total: body.expectedTotal } : {}) })).digest("hex");
    // `created`: this request inserted the order and granted access to it a moment ago, so the access check is skipped.
    const respond = async (order: CheckoutOrder, created = false) => {
      if (order.checkout_hash !== hash) return reply("Idempotency key was already used for a different checkout.", 409);
      if (!created && !await canAccessOrder(order)) return reply("Order access denied.", 403);
      if (order.status === "refunded") return reply("This order was refunded.", 409);
      if (order.is_dev) {
        if (!configuration.dev) return reply("Development order unavailable.", 403);
        await fulfilOrder(`nopay_${order.id}`, null);
        return NextResponse.json({ orderId: order.id, noPayment: true });
      }
      // Orders created before the popup keep their payment link.
      if (order.payment_url) return NextResponse.json({ orderId: order.id, paymentUrl: order.payment_url });
      // What the Razorpay popup (Magic Checkout) needs. The key id is public by design; the secret never leaves the server.
      const popup = (razorpayOrderId: string) => NextResponse.json({ orderId: order.id, razorpay: {
        key: env("RAZORPAY_KEY_ID"), order_id: razorpayOrderId, name: STORE.name,
        prefill: { name: order.name || name, email: order.email, contact: order.phone || phone },
      } });
      if (order.razorpay_order_id?.startsWith("order_")) return popup(order.razorpay_order_id);
      const id = order.id;
      const claimed = await sql`
        insert into payment_attempts (order_id,state)
        select id,'creating' from orders where id = ${id} and status = 'created'
          and razorpay_order_id is null and razorpay_link_id is null and payment_url is null
        on conflict (order_id) do update set state = 'creating', attempts = payment_attempts.attempts + 1, updated_at = now()
          where payment_attempts.state = 'retryable' and payment_attempts.attempts < 3
        returning order_id
      ` as { order_id: string }[];
      if (!claimed.length) {
        const exhausted = await sql`select 1 from payment_attempts where order_id = ${id} and state = 'failed' and attempts >= 3`;
        if (exhausted.length) return reply("Payment setup could not be completed. Please contact support.", 503);
        return NextResponse.json({ orderId: id, pending: true }, { status: 202 });
      }
      try {
        // The API key alone takes payments: a Razorpay payment link, confirmed when the customer returns to their order page
        // (and by the webhook or the nightly check if one is set up). Magic Checkout's popup is opt-in (MAGIC_CHECKOUT=true),
        // and if Razorpay rejects a Magic order (the account is not enabled for it), the customer still gets a payment link.
        if (flag("MAGIC_CHECKOUT")) {
          try {
            const provider = await createMagicOrder({
              orderId: id, amountPaise: order.total, site: configuration.site,
              items: order.items.map(i => ({ slug: i.slug, title: i.title, price: i.price })),
            });
            await sql`
              with attached as (
                update orders set razorpay_order_id = ${provider.id}
                where id = ${id} and razorpay_order_id is null returning id
              )
              update payment_attempts set state = 'ready', updated_at = now()
              where order_id in (select id from attached)
            `;
            return popup(provider.id);
          } catch (magicError) {
            if (!(magicError instanceof PaymentLinkCreationRejected)) throw magicError;
            console.error("[checkout] Magic Checkout rejected; using a payment link");
          }
        }
        const link = await createPaymentLink({
          amountPaise: order.total, orderId: id, name: order.name || name, email: order.email, phone: order.phone || phone,
          description: order.items.map(i => i.title).join(", ").slice(0, 200),
          callbackUrl: `${configuration.site}/order/${id}`,
        });
        await sql`
          with attached as (
            update orders set razorpay_order_id = ${link.id}, razorpay_link_id = ${link.id}, payment_url = ${link.short_url}
            where id = ${id} and razorpay_order_id is null returning id
          )
          update payment_attempts set state = 'ready', updated_at = now()
          where order_id in (select id from attached)
        `;
        return NextResponse.json({ orderId: id, paymentUrl: link.short_url });
      } catch (error) {
        await sql`update payment_attempts set state = ${error instanceof PaymentLinkCreationRejected ? 'failed' : 'unknown'}, updated_at = now() where order_id = ${id} and state = 'creating'`;
        console.error("[checkout] provider creation needs reconciliation");
        return NextResponse.json({ orderId: id, pending: true, error: "Payment setup is pending verification." }, { status: 202 });
      }
    };
    if (existing.length) return await respond(existing[0]);
    // Everything pricing needs is read in one go with the rate-limit count; the checks below still run in the same order.
    const now = new Date();
    const context = cartLineContext();
    const later = Promise.all([loadOffers(), customerHistory(email), getGstConfig()]);
    context.catch(() => {}); later.catch(() => {});
    const [recent, books] = await Promise.all([
      // shortcut: email cap can be bypassed by address rotation; add shared abuse controls if needed.
      sql`select count(*)::int as n from orders where email = ${email} and created_at > now() - interval '1 hour'` as unknown as Promise<{ n: number }[]>,
      Promise.all((slugs as string[]).map(getBook)),
    ]);
    if ((recent[0]?.n || 0) >= 10) return reply("Too many attempts. Please try again later.", 429);
    const previewMode = configuration.dev && process.env.ALLOW_PREVIEW_CHECKOUT === "true";
    // Demo preview titles show prices but can never be bought in production.
    if (books.some(book => !book || !isSaleable(book) || (!previewMode && book.facts?._demo === "true"))) return reply("A selected product is not available for sale.", 409);
    // A bundle is one line in the bag; what is delivered is the products inside it, each with its own file.
    const parts = await bundleParts(books as Book[]);
    if ([...parts.values()].some(inside => inside.length < 2)) return reply("A selected bundle is not available for sale.", 409);
    const delivered = (books as Book[]).flatMap(book => parts.get(book.slug) ?? [book]);
    if (new Set(delivered.map(book => book.slug)).size !== delivered.length)
      return reply("Your cart has a bundle and an add-on that is already inside it, or two bundles that share add-ons. Remove one and try again.", 409);
    if (!previewMode) {
      for (const book of delivered) {
        if (!book?.file_url || !normaliseFileType(book.file_format)) return reply("Purchased file is not configured for delivery.", 503);
        if (typeof book.file_sha256 !== "string" || book.file_sha256.length !== 64 || !/^[a-f0-9]{64}$/i.test(book.file_sha256))
          return reply("Purchased file integrity is not configured for delivery.", 503);
        if (book.file_url.startsWith("private:")) {
          if (!/^[^\\/:\x00]+$/.test(book.file_url.slice(8)) || [".", ".."].includes(book.file_url.slice(8)))
            return reply("Purchased file is not configured for delivery.", 503);
        } else {
          const url = new URL(book.file_url);
          const privateBlob = /^[a-z0-9-]+\.private\.blob\.vercel-storage\.com$/.test(url.hostname);
          if (url.protocol !== "https:" || url.username || url.password || url.port ||
              (privateBlob ? !env("BLOB_READ_WRITE_TOKEN") : !isExternalFileUrl(url.href)))
            return reply("Purchased file storage is not configured.", 503);
        }
      }
    }
    // The only pricing path: offers are priced on the server, and the customer must have seen this exact total.
    const [[offers, customer, gstConfig], lines] = await Promise.all([later, cartLines(books as Book[], now, context)]);
    const basePricing = priceCart(lines, offers, { now, code: coupon || null, customer });
    // The tax split is the store's GST setting (Admin > GST settings), never a customer choice.
    const supplyMode = gstConfig.mode;
    // Each product is taxed at its own GST rate (blank on the product = the store rate).
    const rateOf = new Map((books as Book[]).map((b) => [b.slug, productGstRate(b.facts) ?? gstConfig.ratePercent]));
    const modeOf = new Map((books as Book[]).map((b) => [b.slug, productGstMode(b.facts)]));
    const gst = calculateGstForLines(basePricing.lines.map((l) => ({ slug: l.slug, taxablePaise: l.price, ratePercent: rateOf.get(l.slug) ?? gstConfig.ratePercent, mode: modeOf.get(l.slug) })), supplyMode);
    const pricing = { ...basePricing, gst, total: gst.total };
    if (body.expectedTotal !== undefined && body.expectedTotal !== pricing.total)
      return NextResponse.json({ error: "Prices changed.", pricing }, { status: 409 });
    const items = books.flatMap((book, i): OrderItem[] => {
      const line = pricing.lines[i], inside = parts.get(book!.slug);
      if (!inside) return [{
        slug: book!.slug, title: book!.title, price: line.price, discount: line.discount, list_price: book!.price_inr, gst_rate: gst.lineRates[book!.slug] ?? 0,
        file_url: book!.file_url, file_format: book!.file_format, file_sha256: book!.file_sha256,
        edition: book!.edition || null,
      }];
      // A bundle is ONE line with its own price. It keeps a snapshot of the files it includes; the download builds one ZIP from them.
      return [{
        slug: book!.slug, title: book!.title, price: line.price, discount: line.discount, list_price: book!.price_inr, gst_rate: gst.lineRates[book!.slug] ?? 0,
        file_url: null, file_format: "ZIP", file_sha256: null, edition: null,
        includes: inside.map(p => ({ slug: p.slug, title: p.title, name: partFileName(p), file_url: p.file_url, file_format: p.file_format, file_sha256: p.file_sha256 })),
      }];
    });
    const { subtotal } = computeTotals(pricing.lines.map(l => l.base));
    const tax = gst.gstAmount;
    const total = gst.total;
    const id = crypto.randomBytes(18).toString("base64url");
    // Offer and GST snapshot columns are additive; fall back cleanly if an older test schema lacks them.
    const insertWithGst = async () => (pricing.applied.length ? await sql`
      insert into orders (id,name,email,phone,items,subtotal,tax,total,discount,offers,gst_rate,gst_mode,cgst,sgst,igst,checkout_key,checkout_hash,reader_id,is_dev,razorpay_order_id)
      values (${id},${name},${email},${phone},${JSON.stringify(items)}::jsonb,${subtotal},${tax},${total},${pricing.discount},${JSON.stringify(pricing.applied)}::jsonb,
        ${gst.ratePercent},${gst.mode},${gst.cgst},${gst.sgst},${gst.igst},
        ${key},${hash},${reader?.id || null},${configuration.dev},${configuration.dev ? `nopay_${id}` : null})
      on conflict (checkout_key) do nothing returning *
    ` : await sql`
      insert into orders (id,name,email,phone,items,subtotal,tax,total,gst_rate,gst_mode,cgst,sgst,igst,checkout_key,checkout_hash,reader_id,is_dev,razorpay_order_id)
      values (${id},${name},${email},${phone},${JSON.stringify(items)}::jsonb,${subtotal},${tax},${total},
        ${gst.ratePercent},${gst.mode},${gst.cgst},${gst.sgst},${gst.igst},
        ${key},${hash},${reader?.id || null},${configuration.dev},${configuration.dev ? `nopay_${id}` : null})
      on conflict (checkout_key) do nothing returning *
    `) as CheckoutOrder[];
    const insertLegacy = async () => (pricing.applied.length ? await sql`
      insert into orders (id,name,email,phone,items,subtotal,tax,total,discount,offers,checkout_key,checkout_hash,reader_id,is_dev,razorpay_order_id)
      values (${id},${name},${email},${phone},${JSON.stringify(items)}::jsonb,${subtotal},${tax},${total},${pricing.discount},${JSON.stringify(pricing.applied)}::jsonb,
        ${key},${hash},${reader?.id || null},${configuration.dev},${configuration.dev ? `nopay_${id}` : null})
      on conflict (checkout_key) do nothing returning *
    ` : await sql`
      insert into orders (id,name,email,phone,items,subtotal,tax,total,checkout_key,checkout_hash,reader_id,is_dev,razorpay_order_id)
      values (${id},${name},${email},${phone},${JSON.stringify(items)}::jsonb,${subtotal},${tax},${total},
        ${key},${hash},${reader?.id || null},${configuration.dev},${configuration.dev ? `nopay_${id}` : null})
      on conflict (checkout_key) do nothing returning *
    `) as CheckoutOrder[];
    let inserted: CheckoutOrder[];
    try {
      inserted = await insertWithGst();
    } catch (err) {
      if (err && typeof err === "object" && "code" in err && (err as { code?: string }).code === "42703") {
        inserted = await insertLegacy();
      } else {
        throw err;
      }
    }
    if (!inserted.length) {
      const raced = await sql`select * from orders where checkout_key = ${key}` as CheckoutOrder[];
      return raced[0] ? await respond(raced[0]) : reply("Checkout is pending.", 202);
    }
    if (!reader) await grantGuestOrder(id);
    return await respond(inserted[0], true);
  } catch {
    console.error("[checkout] checkout failed");
    return reply("Could not start checkout. Please try again with the same idempotency key.", 503);
  }
}
