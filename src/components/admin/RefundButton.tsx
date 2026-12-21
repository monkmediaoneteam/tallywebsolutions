"use client";
import { useState } from "react";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { rupees } from "@/lib/money";

/** Full refund through Razorpay. The dialog names the amount, and the server refunds only that amount. */
export default function RefundButton({ id, amount, customer }: { id: string; amount: number; customer: string }) {
  const [busy, setBusy] = useState(false);
  return <AlertDialog.Root onOpenChange={(open, event) => { if (!open && busy) event.cancel(); }}>
    <AlertDialog.Trigger className="btn btn-danger">Refund</AlertDialog.Trigger>
    <AlertDialog.Portal className="admin-metis am-layer">
      <AlertDialog.Backdrop className="am-backdrop" />
      <AlertDialog.Popup className="am-dialog">
        <AlertDialog.Title className="text-lg font-semibold">Refund {rupees(amount)}?</AlertDialog.Title>
        <AlertDialog.Description className="mt-2 text-ink-soft">
          Razorpay sends {rupees(amount)} back to {customer}, to the account they paid from. Their downloads stop. This cannot be undone.
        </AlertDialog.Description>
        <form action="/api/admin/orders" method="post" className="mt-4 grid gap-4" onSubmit={(e) => { if (busy) e.preventDefault(); else setBusy(true); }}>
          <input type="hidden" name="id" value={id} /><input type="hidden" name="action" value="refund" /><input type="hidden" name="amount" value={amount} />
          <label className="text-sm">Reason, for your records (optional)<input name="reason" maxLength={300} className="field-input mt-1" /></label>
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialog.Close className="btn" disabled={busy}>Keep the order</AlertDialog.Close>
            <button type="submit" className="btn btn-danger" aria-busy={busy}>{busy ? "Refunding…" : `Refund ${rupees(amount)}`}</button>
          </div>
        </form>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  </AlertDialog.Root>;
}
