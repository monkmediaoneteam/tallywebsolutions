"use client";
import { Menu } from "@base-ui/react/menu";
import { TrendingUp, ArrowDown, ArrowUp, Copy, Ellipsis, ExternalLink, Eye, EyeOff, List, Mail, Pencil, Phone, Plus, RotateCcw, Trash2, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = { up: ArrowUp, down: ArrowDown, copy: Copy, open: ExternalLink, show: Eye, hide: EyeOff, list: List, mail: Mail, edit: Pencil, call: Phone, add: Plus, reset: RotateCcw, delete: Trash2, trend: TrendingUp };

/** One action: a link, a form post, or (inside client components) a function. Plain data, so server pages can pass it. */
export type RowAction = {
  label: string; icon: string; danger?: boolean; disabled?: boolean;
  href?: string; newTab?: boolean;
  post?: { url: string; fields: Record<string, string> }; confirm?: string;
  run?: () => void;
};

// The same request a <form> on the page would send, so the routes' own checks still apply.
function send({ url, fields }: NonNullable<RowAction["post"]>) {
  const form = document.createElement("form");
  form.method = "post"; form.action = url; form.hidden = true;
  for (const [name, value] of Object.entries(fields)) form.append(Object.assign(document.createElement("input"), { type: "hidden", name, value }));
  document.body.append(form);
  form.submit();
}

/** The "⋯" button at the end of a phone row. */
export default function RowMenu({ name, actions }: { name: string; actions: RowAction[] }) {
  return <Menu.Root>
    <Menu.Trigger className="am-more" aria-label={`Actions for ${name}`}><Ellipsis size={20} aria-hidden /></Menu.Trigger>
    <Menu.Portal className="admin-metis am-layer">
      <Menu.Positioner className="am-menu-pos" align="end" sideOffset={2} collisionPadding={12}>
        <Menu.Popup className="am-pop">
          {actions.map((a) => {
            const Icon = ICONS[a.icon], body = <><Icon size={18} strokeWidth={1.75} aria-hidden />{a.label}</>, cls = `am-pop-item ${a.danger ? "danger" : ""}`;
            return a.href
              ? <Menu.LinkItem key={a.label} className={cls} href={a.href} closeOnClick {...(a.newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{body}</Menu.LinkItem>
              : <Menu.Item key={a.label} className={cls} disabled={a.disabled} onClick={() => { if (a.confirm && !window.confirm(a.confirm)) return; if (a.post) send(a.post); else a.run?.(); }}>{body}</Menu.Item>;
          })}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>;
}
