"use client";
import { useState } from "react";
import type { OrderAction } from "@/lib/order-actions";

/** One order action as one button. It locks while it runs, so a second tap cannot send a second email. */
export default function OrderActionButton({ id, action, from, confirm, primary, children, fields }: {
  id: string; action: OrderAction; from?: "delivery"; confirm?: string; primary?: boolean; children: React.ReactNode; fields?: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  return <form action="/api/admin/orders" method="post" className="contents"
    onSubmit={(e) => { if (busy || (confirm && !window.confirm(confirm))) { e.preventDefault(); return; } setBusy(true); }}>
    <input type="hidden" name="id" value={id} /><input type="hidden" name="action" value={action} />{from && <input type="hidden" name="from" value={from} />}
    {fields}
    <button type="submit" className={`btn ${primary ? "btn-primary" : ""}`} aria-busy={busy}>{busy ? "Working…" : children}</button>
  </form>;
}
