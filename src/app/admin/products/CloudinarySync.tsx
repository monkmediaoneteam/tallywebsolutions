"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { isExternalFileUrl } from "@/lib/file-hosts";

export default function CloudinarySync() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rawUrls, setRawUrls] = useState("");
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runSync(useCustom: boolean) {
    setBusy(true);
    setStatus(null);
    setError(null);
    try {
      const urls = useCustom
        ? rawUrls
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter((line) => isExternalFileUrl(line))
        : undefined;
      if (useCustom && (!urls || urls.length === 0)) {
        setError("Paste at least one public https image link.");
        setBusy(false);
        return;
      }
      const res = await fetch("/api/admin/products/sync-cloudinary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls, overwriteExisting }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        updatedProducts?: number;
        skippedProducts?: number;
        updatedModules?: number;
      };
      if (!res.ok) {
        setError(data.error ?? "Sync failed.");
      } else {
        setStatus(
          `Updated ${data.updatedProducts ?? 0} product covers and ${data.updatedModules ?? 0} banners (${data.skippedProducts ?? 0} unchanged).`,
        );
        router.refresh();
      }
    } catch {
      setError("Network error while applying image links.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-4 rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">Image links (saves Vercel Blob bandwidth)</p>
          <p className="text-xs text-ink-soft">
            Replaces Vercel Blob covers and banners with images hosted elsewhere, matched by file name. Any public https image host works.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void runSync(false)}>
            <RefreshCw size={15} className={busy ? "animate-spin" : ""} aria-hidden="true" />
            {busy ? "Applying…" : "Apply saved image links"}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setOpen((v) => !v)}>
            {open ? "Hide pasted links" : "Paste image links"}
          </button>
        </div>
      </div>

      {open && (
        <div className="mt-3 space-y-2 border-t border-line pt-3">
          <textarea
            value={rawUrls}
            onChange={(e) => setRawUrls(e.target.value)}
            rows={4}
            placeholder="One image link per line, named after the product, e.g. https://your-image-host/Product_Name.png"
            className="field-input w-full font-mono text-xs"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-ink-soft">
              <input
                type="checkbox"
                checked={overwriteExisting}
                onChange={(e) => setOverwriteExisting(e.target.checked)}
              />
              Overwrite products that already have a non-Blob image
            </label>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void runSync(true)}>
              {busy ? "Applying…" : "Apply pasted links"}
            </button>
          </div>
        </div>
      )}

      {status && <p className="mt-2 text-xs font-medium text-brand" role="status">{status}</p>}
      {error && <p className="mt-2 text-xs font-medium text-danger" role="alert">{error}</p>}
    </div>
  );
}
