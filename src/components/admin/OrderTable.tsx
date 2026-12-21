import Link from "next/link";
import { rupees } from "@/lib/money";
import type { AdminOrderRow } from "@/lib/admin-orders";
import { PhoneList, PhoneRow, shortDay } from "./PhoneList";
import { emailLabel, orderState } from "@/lib/payment-sync";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** The order list, on the Orders screen and the dashboard. */
export default function OrderTable({ rows }: { rows: AdminOrderRow[] }) {
  return <><PhoneList label="Orders">{rows.map((o) => {
    const st = orderState(o), titles = (o.items ?? []).map((i) => i.title), mail = o.email_state && o.email_state !== "sent" && o.email_state !== "cancelled" ? emailLabel[o.email_state] : null;
    return <PhoneRow key={o.id} href={`/admin/orders/${encodeURIComponent(o.id)}`} title={o.name || o.email} end={rupees(o.total)}
      sub={titles.length ? `${titles[0]}${titles.length > 1 ? ` and ${titles.length - 1} more` : ""}` : undefined}
      meta={<><span className={`am-pill ${st.tone}`}>{st.text}</span>{mail && <span className={`am-pill ${mail.tone}`}>{mail.text}</span>}<span>{shortDay(o.created_at)}</span></>} />;
  })}</PhoneList>
  <div className="am-table-wrap am-desk"><table>
    <thead><tr>{["Customer", "Items", "Total", "Status", "Email", "Date"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
    <tbody>{rows.map((o) => {
      const st = orderState(o), paid = o.status === "fulfilled" || o.status === "paid", titles = (o.items ?? []).map((i) => i.title);
      return <tr key={o.id}>
        <td><Link className="font-medium text-brand hover:underline" href={`/admin/orders/${encodeURIComponent(o.id)}`}>{o.name || o.email}</Link>
          {o.name && <span className="block break-all text-ink-soft">{o.email}</span>}</td>
        <td title={titles.join(", ")}>{titles[0] ?? "—"}{titles.length > 1 && <span className="text-ink-soft"> and {titles.length - 1} more</span>}</td>
        <td className="whitespace-nowrap font-medium tabular-nums">{rupees(o.total)}</td>
        <td><span className={`am-pill ${st.tone}`} title={st.hint}>{st.text}</span></td>
        <td >{o.email_state ? <span className={`am-pill ${emailLabel[o.email_state]?.tone ?? "neutral"}`}>{emailLabel[o.email_state]?.text ?? o.email_state}</span>
          : <span className="text-ink-mute">{paid ? "Not sent" : "—"}</span>}</td>
        <td className="text-ink-soft lg:whitespace-nowrap">{when(o.created_at)}</td></tr>;
    })}</tbody></table></div></>;
}
