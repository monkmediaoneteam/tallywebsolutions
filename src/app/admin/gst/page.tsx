import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { readSiteSetting } from "@/lib/site-settings";
import { parseGstConfig } from "@/lib/gst";
import AdminShell from "@/components/AdminShell";
import GstForm from "./GstForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "GST settings", robots: { index: false, follow: false } };

export default async function GstSettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { saved, error } = await searchParams;
  if (!(await isAdmin())) redirect("/admin/login");
  const stored = await readSiteSetting("gst");
  const initial = parseGstConfig(stored.value);

  return (
    <AdminShell active="gst" title="GST settings" subtitle="Set your GST percentage and tax mode. Future invoices apply this rate automatically while past invoices keep their original rate.">
      {stored.missing && (
        <p className="mb-4 rounded-2 border border-danger/30 bg-danger/10 px-4 py-3 text-[15px] text-danger" role="alert">
          Changes cannot be saved yet: apply the database migration <code>013-site-settings.sql</code>.
        </p>
      )}
      {saved && (
        <p className="mb-4 rounded-2 border border-brand/30 bg-brand/5 px-4 py-3 text-[15px] text-brand" role="status">
          Saved. New invoices will automatically use {initial.ratePercent}% GST ({initial.mode === "inter" ? "IGST" : "CGST + SGST"}).
        </p>
      )}
      {error && (
        <p className="mb-4 rounded-2 border border-danger/30 bg-danger/10 px-4 py-3 text-[15px] text-danger" role="alert">
          <strong>Not saved.</strong> {error}
        </p>
      )}
      <GstForm initial={initial} />
    </AdminShell>
  );
}
