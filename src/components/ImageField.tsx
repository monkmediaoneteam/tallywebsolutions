"use client";

import { useEffect, useRef, useState } from "react";
import ImageCropper from "./ImageCropper";
import { put } from "@vercel/blob/client";
import { ImageUp, RefreshCw, X } from "lucide-react";

const MAX = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

// An image slot inside an admin form: preview, upload (straight to private storage, checked by the server) or
// replace, and remove. The chosen image's address goes into a normal form field, so it is saved with the form.
export default function ImageField({ name, label, value = "", hint, ratio = "16 / 7", expect, crop = false, onChange }: { name: string; label: string; value?: string; hint?: string; ratio?: string; crop?: boolean; expect?: { width: number; height: number }; onChange?: (url: string) => void }) {
  const [pending, setPending] = useState<File | null>(null);
  function choose(file: File) {
    setError("");
    if (file.size === 0 || file.size > MAX) { setError("Choose an image up to 5 MB."); return; }
    if (!TYPES.includes(file.type)) { setError("Choose a JPEG, PNG or WebP image."); return; }
    if (crop && expect) setPending(file); else void upload(file);
  }
  const picker = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<{ url: string; size: number; uploadedAt: string }[] | null>(null);
  const [libError, setLibError] = useState("");
  async function openLibrary() {
    setLibError(""); library.current?.showModal();
    if (items) return;
    try {
      const response = await fetch("/api/admin/media", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not load the media library.");
      setItems(result.items ?? []);
    } catch (e) { setLibError(e instanceof Error ? e.message : "Could not load the media library."); setItems([]); }
  }
  function pickFromLibrary(next: string) { setUrl(next); setStatus("Image chosen from the library. Save to put it live."); library.current?.close(); }

  const field = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState(value);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const form = field.current?.closest("form");
    if (!form || (!busy && !pending)) return;
    const wait = (event: Event) => { event.preventDefault(); setError("Finish the image upload before saving."); };
    form.addEventListener("submit", wait);
    return () => form.removeEventListener("submit", wait);
  }, [busy, pending]);
  const changed = url !== value;
  useEffect(() => { onChange?.(url); }, [url]); // eslint-disable-line react-hooks/exhaustive-deps
  const [dims, setDims] = useState<{ width: number; height: number; url: string } | null>(null);
  const [brokenUrl, setBrokenUrl] = useState("");

  async function post(body: object) {
    const response = await fetch("/api/admin/media", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Upload failed. Try again.");
    return result;
  }
  async function upload(file: File) {
    setError(""); setStatus("");
    if (file.size === 0 || file.size > MAX) { setError(`That image is ${(file.size / 1048576).toFixed(1)} MB. The limit is 5 MB.`); return; }
    if (!TYPES.includes(file.type)) { setError("Choose a JPEG, PNG or WebP image."); return; }
    setBusy(true);
    try {
      let sending = true;
      const ticket = await post({ action: "ticket" });
      await put(ticket.pathname, file, { access: "private", token: ticket.token, contentType: file.type,
        onUploadProgress: ({ percentage }) => { if (sending) setStatus(`Uploading ${Math.round(percentage)}%`); } });
      sending = false; // a late, throttled progress event must not overwrite the messages below
      setStatus("Checking the image...");
      const { url: saved } = await post({ action: "finalize", pathname: ticket.pathname });
      setUrl(saved);
      setStatus("Image ready. Save to put it live.");
    } catch (e) { setError(e instanceof Error ? e.message : "Upload failed."); setStatus(""); }
    finally { setBusy(false); }
  }

  return <div ref={field} className="grid gap-2 text-sm" aria-busy={busy || !!pending}>
    {pending && expect && <ImageCropper file={pending} size={expect} onCancel={() => setPending(null)}
      onComplete={(file) => { setPending(null); void upload(file); }} />}
    <span>{label}</span>
    <input type="hidden" name={name} value={url} />
    <div className="relative overflow-hidden rounded-2 border border-line bg-bg-2" style={url ? { aspectRatio: ratio } : { height: 120 }}>
      {url && brokenUrl !== url ? <img src={url} alt="" className="h-full w-full object-cover" onError={() => setBrokenUrl(url)} onLoad={(e) => { setBrokenUrl(""); setDims({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight, url }); }} />
        : <span className="grid h-full w-full place-items-center text-ink-soft"><span className="grid justify-items-center gap-1"><ImageUp size={22} aria-hidden="true" />{url ? "Image unavailable" : "No image yet"}</span></span>}
      {url && <button type="button" onClick={() => { setUrl(""); setStatus("Image removed. Save to apply."); }} disabled={busy}
        className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-ink shadow" aria-label={`Remove ${label.toLowerCase()}`}><X size={16} aria-hidden="true" /></button>}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-ghost min-h-10 px-4 py-2 text-sm" disabled={busy} onClick={() => picker.current?.click()}>
        {url ? <RefreshCw size={15} aria-hidden="true" /> : <ImageUp size={15} aria-hidden="true" />}{busy ? "Uploading..." : url ? "Replace image" : "Upload image"}</button>
    </div>
    <label className="grid gap-1 text-xs text-ink-soft">Or paste an image link (uses no Vercel storage)
      <input value={url} onChange={(e) => setUrl(e.target.value.trim())} maxLength={2000} placeholder="https://… image link (.jpg, .png, .webp)" className="field-input" aria-label={`${label} link`} /></label>
    <button type="button" className="btn btn-ghost min-h-10 px-4 py-2 text-sm" disabled={busy} onClick={openLibrary}>Choose from library</button>
    <dialog ref={library} className="m-auto w-[min(94vw,820px)] rounded-xl border border-line bg-white p-0 text-ink backdrop:bg-ink/40" aria-labelledby={`${name}-library-title`}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h3 id={`${name}-library-title`} className="text-base font-semibold">Media library</h3>
        <button type="button" className="btn btn-ghost min-h-9 px-3 py-1.5 text-sm" onClick={() => library.current?.close()}>Close</button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto p-5">
        {libError && <p className="mb-3 text-sm text-danger" role="alert">{libError}</p>}
        {items === null && <p className="text-sm text-ink-soft" role="status">Loading images...</p>}
        {items && items.length === 0 && !libError && <p className="text-sm text-ink-soft">No uploaded images yet. Upload one with the button next to this field, and it will appear here for reuse.</p>}
        {items && items.length > 0 && <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {items.map((item) => <li key={item.url}>
            <button type="button" onClick={() => pickFromLibrary(item.url)} className={`block w-full overflow-hidden rounded-lg border bg-bg-2 text-left ${url === item.url ? "border-brand ring-2 ring-brand/40" : "border-line hover:border-ink-soft"}`} aria-label={`Use image uploaded ${new Date(item.uploadedAt).toLocaleDateString("en-IN")}`}>
              <img src={item.url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
              <span className="block px-2 py-1.5 text-[11px] text-ink-soft">{new Date(item.uploadedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {Math.round(item.size / 1024)} KB</span>
            </button>
          </li>)}
        </ul>}
      </div>
    </dialog>
    <input ref={picker} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" accept={TYPES.join(",")} disabled={busy}
      onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) choose(file); }} />
    <span className="text-xs text-ink-soft">{hint ?? "JPEG, PNG or WebP, up to 5 MB."}</span>
    {expect && url && dims?.url === url && dims.width > 0 && <SizeNote dims={dims} expect={expect} />}
    {status && <p className={`text-[13px] ${changed ? "text-brand" : "text-ink-soft"}`} role="status">{status}</p>}
    {error && <p className="text-[13px] text-danger" role="alert">{error}</p>}
  </div>;
}

// Compares the chosen image with the section's size: a different shape is cropped to fit; a smaller one may look soft.
// SVG artwork scales cleanly and browsers do not report a reliable size for it, so it is not checked.
function SizeNote({ dims, expect }: { dims: { width: number; height: number; url: string }; expect: { width: number; height: number } }) {
  if (/\.svg($|\?)/i.test(dims.url)) return null;
  const off = Math.abs(dims.width / dims.height - expect.width / expect.height) / (expect.width / expect.height);
  const small = dims.width < expect.width * 0.75;
  if (off <= 0.05 && !small) return <p className="text-[13px] text-brand">Image is {dims.width} × {dims.height} px: a good fit for this section.</p>;
  return <p className={`text-[13px] ${small ? "font-medium text-danger" : "text-gold"}`} role={small ? "alert" : undefined}>Image is {dims.width} × {dims.height} px; this section is {expect.width} × {expect.height} px.
    {off > 0.05 ? " The shape differs, so the image will be cropped to fit." : ""}{small ? ` It will be stretched about ${Math.round((expect.width / dims.width) * 10) / 10}× and look blurry. Upload one at least ${expect.width} px wide.` : ""}</p>;
}
