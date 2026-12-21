import Link from "next/link";
import { rupees } from "@/lib/money";
import type { AdminOrderRow } from "@/lib/admin-orders";
import { emailLabel, orderState } from "@/lib/payment-sync";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** The order list, on the Orders screen and the dashboard. On a phone each order is a card. */
export default function OrderTable({ rows }: { rows: AdminOrderRow[] }) {
  return <div className="am-table-wrap"><table className="am-cards">
    <thead><tr>{["Customer", "Items", "Total", "Status", "Email", "Date"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
    <tbody>{rows.map((o) => {
      const st = orderState(o), paid = o.status === "fulfilled" || o.status === "paid", titles = (o.items ?? []).map((i) => i.title);
      return <tr key={o.id}>
        <td className="full"><Link className="font-medium text-brand hover:underline" href={`/admin/orders/${encodeURIComponent(o.id)}`}>{o.name || o.email}</Link>
          {o.name && <span className="block break-all text-ink-soft">{o.email}</span>}</td>
        <td className="full" title={titles.join(", ")}>{titles[0] ?? "—"}{titles.length > 1 && <span className="text-ink-soft"> and {titles.length - 1} more</span>}</td>
        <td data-label="Total" className="whitespace-nowrap font-medium tabular-nums">{rupees(o.total)}</td>
        <td data-label="Status"><span className={`am-pill ${st.tone}`} title={st.hint}>{st.text}</span></td>
        <td data-label="Email" className={paid || o.email_state ? "" : "off"}>{o.email_state ? <span className={`am-pill ${emailLabel[o.email_state]?.tone ?? "neutral"}`}>{emailLabel[o.email_state]?.text ?? o.email_state}</span>
          : <span className="text-ink-mute">{paid ? "Not sent" : "—"}</span>}</td>
        <td data-label="Date" className="text-ink-soft lg:whitespace-nowrap">{when(o.created_at)}</td></tr>;
    })}</tbody></table></div>;
}
