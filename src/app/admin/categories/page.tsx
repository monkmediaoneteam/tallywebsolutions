import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { isAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import AdminShell from "@/components/AdminShell";
import NameAndSlug from "./NameAndSlug";
import ImageField from "@/components/ImageField";
import ActionForm from "@/components/ActionForm";
import Notice from "@/components/admin/Notice";

export const dynamic = "force-dynamic";
export const metadata = { title: "Categories", robots: { index: false, follow: false } };
type Row = { slug: string; name: string; parent_slug: string | null; image_url: string | null; colour: string | null; sort: number; status: string; books: number; updated_at: string };

export default async function Categories({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { saved, error } = await searchParams;
  const rows = await sql`select c.*, (select count(*)::int from books b where b.category_slug=c.slug) books
    from categories c order by c.sort, c.name` as Row[];
  const form = (c?: Row) => <ActionForm key={c ? String(c.updated_at) : "new"} action="/api/admin/categories"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    <input type="hidden" name="id" value={c?.slug ?? ""} />
    <input type="hidden" name="mode" value={c ? "edit" : "create"} />
    {c ? <>
      <label className="text-sm">Name<input name="name" required maxLength={80} className="field-input mt-1" defaultValue={c.name} /></label>
      <label className="text-sm">Web address<input name="slug" required readOnly className="field-input mt-1 bg-bg-2 text-ink-soft" defaultValue={c.slug} /></label>
    </> : <NameAndSlug />}
    <label className="text-sm">Parent<select name="parent_slug" className="field-input mt-1" defaultValue={c?.parent_slug ?? ""}><option value="">None</option>
      {rows.filter((r) => r.slug !== c?.slug).map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}</select></label>
    <label className="text-sm">Colour<input name="colour" type="color" className="field-input mt-1 h-[46px]" defaultValue={c?.colour ?? "#FFD93D"} /></label>
    <div className="sm:col-span-2"><ImageField name="image_url" label="Category image (optional)" value={c?.image_url ?? ""} ratio="16 / 9" hint="Shown on the homepage category tile, about 800 × 450. JPEG, PNG or WebP, up to 5 MB." /></div>
    <label className="text-sm">Order<input name="sort" type="number" className="field-input mt-1" defaultValue={c?.sort ?? 0} /></label>
    <label className="text-sm">Status<select name="status" className="field-input mt-1" defaultValue={c?.status ?? "published"}><option value="published">Shown</option><option value="draft">Hidden</option>{c?.status === "archived" && <option value="archived">Hidden (archived)</option>}</select></label>
    <div className="flex flex-wrap gap-2 sm:col-span-full"><button className="btn btn-primary" type="submit">{c ? "Save category" : "Add category"}</button>
      {c && <button className="btn btn-danger" type="submit" name="action" value="delete" formNoValidate data-confirm={`Delete the category "${c.name}"? This cannot be undone.`}>Delete</button>}</div>
  </div></ActionForm>;
  return <AdminShell active="categories" title="Categories" subtitle="Categories drive the header, category pages, homepage tiles and filters.">
    {saved && <Notice>{saved === "deleted" ? "Category deleted." : "Saved. The store is updated."}</Notice>}
    {error && <Notice tone="bad"><strong>Not saved.</strong> {error}</Notice>}
    <details className="am-card mb-4 p-4" open={!rows.length}><summary className="flex cursor-pointer items-center gap-2 font-medium"><Plus size={16} aria-hidden="true" />New category</summary><div className="pt-4" key={rows.length}>{form()}</div></details>
    <div className="grid gap-2">{rows.map((c) => <details key={c.slug} id={c.slug} className="am-card p-4">
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1"><span className="inline-block h-4 w-4 shrink-0 rounded" style={{ background: c.colour ?? "#ddd" }} aria-hidden="true" />
        <span className="font-medium">{c.name}</span>{c.parent_slug && <span className="text-ink-soft">in {rows.find((r) => r.slug === c.parent_slug)?.name ?? c.parent_slug}</span>}
        <span className="ml-auto text-ink-soft">{c.books} {c.books === 1 ? "product" : "products"}</span><span className={`am-pill ${c.status === "published" ? "good" : ""}`}>{c.status === "published" ? "Shown" : "Hidden"}</span></summary>
      <div className="pt-4">{form(c)}</div></details>)}</div>
  </AdminShell>;
}
