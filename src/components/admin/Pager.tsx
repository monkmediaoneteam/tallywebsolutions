import Link from "next/link";

/** "1–25 of 80" with Previous and Next, for every admin list. */
export default function Pager({ page, size, total, href }: { page: number; size: number; total: number; href: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (!total) return null;
  return <div className="am-pager"><span>{(page - 1) * size + 1}–{Math.min(page * size, total)} of {total}</span>
    {pages > 1 && <nav aria-label="Pages">{page > 1 && <Link className="btn" href={href(page - 1)}>Previous</Link>}{page < pages && <Link className="btn" href={href(page + 1)}>Next</Link>}</nav>}</div>;
}
