"use client";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { Drawer } from "@base-ui/react/drawer";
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

function Pending() {
  return useLinkStatus().pending ? <LoaderCircle size={15} className="am-spin" aria-hidden /> : null;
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
    <input ref={input} id={id} name="q" type="search" required placeholder={id === "am-menu-search" ? "Search the admin" : "Search orders, products, customers"} />
    <span className="am-kbd" aria-hidden="true">Ctrl K</span>
  </form>;
}

function AdminLinks({ active, onChoose }: { active: AdminSection; onChoose?: () => void }) {
  return <nav aria-label="Admin">
    {GROUPS.map((group) => <div key={group}>
      {group !== "Store" && <p className="am-nav-label">{group}</p>}
      <ul className="am-nav">
        {ADMIN_SCREENS.filter((n) => n.group === group).map((n) => {
          const Icon = ICONS[n.key];
          return <li key={n.key}><Link href={n.href} aria-current={active === n.key ? "page" : undefined} onClick={onChoose}>
            <Icon size={18} strokeWidth={1.75} aria-hidden={true} />{n.label}<Pending /></Link></li>;
        })}
      </ul>
    </div>)}
  </nav>;
}

/** Phones and tablets: one button opens the whole menu. Swipe left, tap outside, Esc or choosing a screen closes it. */
export function AdminMenu({ active }: { active: AdminSection }) {
  const [open, setOpen] = useState(false);
  // A phone turned to a wide screen gets the fixed sidebar, so the drawer must not stay open over it.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 901px)"), close = () => { if (wide.matches) setOpen(false); };
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);
  return <Drawer.Root open={open} onOpenChange={setOpen} swipeDirection="left">
    <Drawer.Trigger className="round-btn am-menu-btn" aria-label="Open menu"><Menu size={20} aria-hidden /></Drawer.Trigger>
    <Drawer.Portal className="admin-metis am-layer">
      <Drawer.Backdrop className="am-backdrop" />
      <Drawer.Viewport className="am-drawer-view">
        <Drawer.Popup className="am-drawer" finalFocus={(how) => how === "keyboard"}>
          <div className="am-drawer-top">
            <Drawer.Title className="font-semibold">Menu</Drawer.Title>
            <Drawer.Close className="round-btn" aria-label="Close menu"><X size={18} aria-hidden /></Drawer.Close>
          </div>
          <Drawer.Content className="am-drawer-body">
            <AdminSearch id="am-menu-search" />
            <AdminLinks active={active} onChoose={() => setOpen(false)} />
          </Drawer.Content>
        </Drawer.Popup>
      </Drawer.Viewport>
    </Drawer.Portal>
  </Drawer.Root>;
}

/** Computers: the menu is always there. */
export default function AdminSidebar({ active }: { active: AdminSection }) {
  return <aside className="am-sidebar"><AdminLinks active={active} /></aside>;
}
