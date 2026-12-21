import Link from "next/link";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/admin-auth";
import { rupees } from "@/lib/money";
import { deliveryProblems } from "@/lib/delivery-problems";
import Notice from "@/components/admin/Notice";
import OrderActionButton from "@/components/admin/OrderActionButton";

const LIMIT = 50;
const WHY = {
  "not-delivered": { text: "Paid, but the download was not unlocked.", action: "check", label: "Check payment" },
  email: { text: "The download email failed.", action: "email", label: "Send email" },
  waiting: { text: "The download email is still waiting to be sent.", action: "email", label: "Send now" },
  file: { text: "A bought file is missing, so the customer cannot download it.", action: "restore-files", label: "Add the current file" },
} as const;

export default async function DeliveryPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { notice, error } = await searchParams;
  const { rows, total } = await deliveryProblems(sql, LIMIT);
  return <section>
    {notice && <Notice>{notice}</Notice>}{error && <Notice tone="bad">{error}</Notice>}
    <p className="mb-4 max-w-2xl text-ink-soft">Paid orders where the customer may not have their files. {total ? `${total} ${total === 1 ? "order needs" : "orders need"} a look${total > LIMIT ? `; the newest ${LIMIT} are shown` : ""}.` : ""}</p>
    {!rows.length ? <p className="am-card p-8 text-center">No problems. Every paid order is delivered.</p>
      : <ul className="grid gap-3">{rows.map((o) => { const why = WHY[o.why]; return <li key={o.id} className="am-card flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4">
        <div className="min-w-0"><Link className="break-all font-medium text-brand hover:underline" href={`/admin/orders/${encodeURIComponent(o.id)}`}>{o.name || o.email}</Link>
          <p className="text-ink-soft">{rupees(o.total)} · {new Date(o.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}</p>
          <p className="mt-1">{why.text}</p></div>
        <div className="flex flex-wrap gap-2"><OrderActionButton id={o.id} action={why.action} from="delivery" primary confirm={why.action === "restore-files" ? "Give this order the file each product has now?" : undefined}>{why.label}</OrderActionButton>
          <Link className="btn" href={`/admin/orders/${encodeURIComponent(o.id)}`}>Open order</Link></div></li>; })}</ul>}
  </section>;
}
