import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Everything sold here is a download: every address is serviceable, with no shipping fee and no cash on delivery.
const handle = async (req: Request) => {
  let addresses: unknown[] = [];
  try { const body = JSON.parse(await req.text() || "{}"); if (Array.isArray(body?.addresses)) addresses = body.addresses.slice(0, 20); } catch { /* none sent */ }
  const out = addresses.filter((a): a is Record<string, unknown> => !!a && typeof a === "object").map((a) => ({
    id: String(a.id ?? "0"), zipcode: String(a.zipcode ?? ""), ...(a.state_code ? { state_code: String(a.state_code) } : {}), country: String(a.country ?? "IN").slice(0, 2),
    shipping_methods: [{ id: "1", description: "Download link is emailed and shown right after payment", name: "Instant digital delivery", serviceable: true, shipping_fee: 0, cod: false, cod_fee: 0 }],
  }));
  return NextResponse.json({ addresses: out }, { headers: { "cache-control": "no-store" } });
};
export { handle as GET, handle as POST };
