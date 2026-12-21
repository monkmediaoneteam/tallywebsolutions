/**
 * Admin chrome: fixed top bar with search, a 240px sidebar that becomes a slide-in menu on phones, and a page header
 * with title, subtitle and actions. Styles live in src/styles/admin-metis.css (scoped to .admin-metis).
 */
import Link from "next/link";
import { LogOut, Store } from "lucide-react";
import { STORE } from "@/lib/store";
import type { AdminSection } from "@/lib/admin-screens";
import AdminSidebar, { AdminMenu, AdminSearch } from "./AdminNav";

export type { AdminSection };

export default function AdminShell({
  active,
  title,
  subtitle,
  actions,
  children,
}: {
  active: AdminSection;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="admin-metis">
      <header className="am-header">
        <AdminMenu active={active} />
        <Link href="/admin" className="am-brand" aria-label={`${STORE.name} admin`}>
          <img src="/assets/tallysync-logo.png" alt={STORE.name} style={{ height: 32, width: "auto", objectFit: "contain" }} />
        </Link>
        <AdminSearch id="am-search-input" />
        <div className="am-header-end">
          <a className="round-btn" href="/" target="_blank" rel="noopener noreferrer" aria-label="View storefront" title="View storefront"><Store size={16} aria-hidden="true" /></a>
          <form action="/api/reader/sign-out" method="post">
            <button type="submit" className="am-user" aria-label="Sign out"><LogOut size={16} aria-hidden="true" /><span>Sign out</span></button>
          </form>
        </div>
      </header>

      <div className="am-shell">
        <AdminSidebar active={active} />
        <main className="am-main min-w-0">
          <div className="am-page-head">
            <div className="min-w-0">
              <h1 className="am-page-title">{title}</h1>
              {subtitle && <p className="am-page-sub">{subtitle}</p>}
            </div>
            {actions && <div className="am-page-actions">{actions}</div>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
