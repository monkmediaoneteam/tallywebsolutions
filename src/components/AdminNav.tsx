"use client";
import { useEffect, useRef, type ComponentType } from "react";
import Link, { useLinkStatus } from "next/link";
import {
  ChartNoAxesColumn, FolderTree, HardDrive, Image, Layers, LayoutDashboard, LayoutList,
  LoaderCircle, Menu, Package, Palette, Percent, Search, Settings2, ShoppingBag, Tag, Truck, Users, X,
} from "lucide-react";
import { ADMIN_SCREENS, type AdminSection } from "@/lib/admin-screens";

const ICONS: Record<string, ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean }>> = {
  overview: LayoutDashboard, analytics: ChartNoAxesColumn, orders: ShoppingBag, customers: Users, books: Package, offers: Tag, categories: FolderTree, gst: Percent,
  collections: Layers, banners: Image, seo: Search, homepage: LayoutList, theme: Palette, modules: Settings2, delivery: Truck, storage: HardDrive,
};
const GROUPS = ["Store", "Content", "Platform"] as const;
const MENU = "am-menu";

function Pending() {
  return useLinkStatus().pending ? <LoaderCircle size={15} className="am-spin" aria-hidden /> : null;
}

/** Phones open the menu with this; the sidebar itself is the popover, so Esc and a tap outside close it. */
export function AdminMenuButton() {
  return <button type="button" className="round-btn am-menu-btn" popoverTarget={MENU} aria-label="Open menu"><Menu size={18} aria-hidden /></button>;
}

export function AdminSearch({ id }: { id: string }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (id !== "am-search-input") return;
    const focus = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); input.current?.focus(); input.current?.select(); } };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, [id]);
  return <form className="am-search" role="search" action="/admin/search" method="get">
    <Search size={16} aria-hidden="true" />
    <label className="sr-only" htmlFor={id}>Search orders, products and customers</label>
    <input ref={input} id={id} name="q" type="search" required placeholder="Search orders, products, customers" />
    <span className="am-kbd" aria-hidden="true">Ctrl K</span>
  </form>;
}

export default function AdminSidebar({ active }: { active: AdminSection }) {
  const box = useRef<HTMLElement>(null);
  const close = () => { if (box.current?.matches(":popover-open")) box.current.hidePopover(); };
  return <aside ref={box} id={MENU} popover="auto" className="am-sidebar">
    <div className="am-sidebar-top">
      <span className="font-semibold">Menu</span>
      <button type="button" className="round-btn" popoverTarget={MENU} popoverTargetAction="hide" aria-label="Close menu"><X size={18} aria-hidden /></button>
    </div>
    <div className="am-sidebar-search"><AdminSearch id="am-menu-search" /></div>
    <nav aria-label="Admin">
      {GROUPS.map((group) => <div key={group}>
        {group !== "Store" && <p className="am-nav-label">{group}</p>}
        <ul className="am-nav">
          {ADMIN_SCREENS.filter((n) => n.group === group).map((n) => {
            const Icon = ICONS[n.key];
            return <li key={n.key}><Link href={n.href} aria-current={active === n.key ? "page" : undefined} onClick={close}>
              <Icon size={18} strokeWidth={1.75} aria-hidden={true} />{n.label}<Pending /></Link></li>;
          })}
        </ul>
      </div>)}
    </nav>
  </aside>;
}
