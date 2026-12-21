import Link from "next/link";
import RowMenu, { type RowAction } from "./RowMenu";

/** Phones only: a list in place of a table (give the table's wrapper the class am-desk). */
export function PhoneList({ label, children }: { label: string; children: React.ReactNode }) {
  return <ul className="am-rows" aria-label={label}>{children}</ul>;
}

/** One row. Tapping anywhere on it opens `href`; everything else is in the menu at the end. */
export function PhoneRow({ href, media, title, sub, meta, end, tools, actions, name, dim }: {
  href: string; media?: React.ReactNode; title: string; sub?: React.ReactNode; meta?: React.ReactNode; end?: React.ReactNode;
  tools?: React.ReactNode; actions?: RowAction[]; name?: string; dim?: boolean;
}) {
  return <li className={dim ? "dim" : undefined}>
    {media}
    <div className="am-row-text">
      <Link href={href} className="am-row-title">{title}</Link>
      {sub && <p className="am-row-sub">{sub}</p>}
      {meta && <p className="am-row-meta">{meta}</p>}
    </div>
    {end && <span className="am-row-end">{end}</span>}
    {tools && <div className="am-row-tools">{tools}</div>}
    {actions && <RowMenu name={name ?? title} actions={actions} />}
  </li>;
}

/** 21 Dec, with the year only when it is not this year. */
export const shortDay = (iso: string) => {
  const d = new Date(iso), year = (x: Date) => x.toLocaleDateString("en-IN", { year: "numeric", timeZone: "Asia/Kolkata" });
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata", ...(year(d) !== year(new Date()) && { year: "numeric" }) });
};
