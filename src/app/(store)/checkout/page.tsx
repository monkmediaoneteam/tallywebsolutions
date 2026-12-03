import Link from "next/link";
import { preconnect, preload } from "react-dom";
import { flag } from "@/lib/env";
import { getBooks } from "@/lib/db";
import { publicBook, visibleBook } from "@/components/book-data";
import CheckoutForm from "./CheckoutForm";
import { MAGIC_CHECKOUT_SRC } from "@/lib/magic-checkout";
import { seoMetadata } from "@/lib/seo-meta";

export const dynamic = "force-dynamic";
export async function generateMetadata() { return seoMetadata("/checkout"); }

export default async function Checkout({ searchParams }: { searchParams: Promise<{ book?: string | string[] }> }) {
  const [query, records] = await Promise.all([searchParams, getBooks()]);
  // "Continue to pay" opens Razorpay's popup: its script and servers are fetched now, not when the button is pressed.
  // rzp.io stays for orders created before the popup, which still pay through their payment link.
  if (flag("COMMERCE_ENABLED")) {
    preload(MAGIC_CHECKOUT_SRC, { as: "script" });
    for (const origin of ["https://checkout.razorpay.com", "https://api.razorpay.com", "https://rzp.io"]) preconnect(origin);
  }
  const slug = Array.isArray(query.book) ? query.book[0] : query.book;
  const books = records.filter(visibleBook).map((book) => publicBook(book));
  if (slug && !books.some((book) => book.slug === slug)) return <div className="wrap section empty-state"><h1 className="title title-lg">That add-on is not available.</h1><Link className="btn btn-ghost" href="/search">Browse all add-ons</Link></div>;
  return <div className="wrap section"><div className="page-heading"><h1>Checkout</h1>
    <ol className="checkout-steps" aria-label="Checkout steps"><li aria-current="step">Your details</li><li>Secure payment</li><li>Download</li></ol></div>
    <CheckoutForm books={books} initialSlug={slug} enabled={flag("COMMERCE_ENABLED")} />
  </div>;
}
