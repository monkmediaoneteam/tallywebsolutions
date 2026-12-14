// Product files can live outside Vercel Blob, so a full Blob quota never stops the store selling.
// res.cloudinary.com (raw uploads) is allowed by default; BOOK_STORAGE_ALLOWED_HOSTS adds more, comma separated.
export const DEFAULT_FILE_HOSTS = ["res.cloudinary.com"];

export function allowedFileHosts(): string[] {
  const extra = (process.env.BOOK_STORAGE_ALLOWED_HOSTS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return [...new Set([...DEFAULT_FILE_HOSTS, ...extra])];
}

export function isExternalFileUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && allowedFileHosts().includes(url.hostname.toLowerCase());
  } catch { return false; }
}
