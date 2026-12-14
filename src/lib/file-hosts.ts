// Product files can live on any public https file host, so a full Vercel Blob quota never stops the store selling.
// The checksum recorded when a file is linked is checked on every download, so a changed file is never delivered.
// Addresses on this machine or a private network are refused (the server fetches the link).

const PRIVATE_HOST = /^(localhost|.*\.localhost|.*\.local|.*\.internal|metadata\.google\.internal)$/i;
const PRIVATE_IPV4 = /^(0|10|127)\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\.|^192\.168\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./;

export function isExternalFileUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  let url: URL;
  try { url = new URL(value); } catch { return false; }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  if (/\.private\.blob\.vercel-storage\.com$/.test(host)) return false; // private Blob has its own path
  if (PRIVATE_HOST.test(host) || host.startsWith("[") || PRIVATE_IPV4.test(host) || /^\d+$/.test(host)) return false;
  return host.includes(".");
}

/** Downloads a linked file (following up to 3 redirects, each checked), refusing web pages and anything over max bytes. */
export async function fetchExternalFile(link: string, max: number): Promise<Uint8Array> {
  let current = link;
  for (let hop = 0; hop < 4; hop++) {
    if (!isExternalFileUrl(current)) throw new Error("This link is not a public https file address.");
    const res = await fetch(current, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(30000) });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) { current = new URL(res.headers.get("location")!, current).href; continue; }
    if (!res.ok || !res.body) throw new Error("The link could not be downloaded.");
    if ((res.headers.get("content-type") || "").toLowerCase().includes("text/html"))
      throw new Error("The link opens a web page, not the file. Use the host's direct download link.");
    if (Number(res.headers.get("content-length") || 0) > max) throw new Error("Files can be at most 5 MB.");
    const reader = res.body.getReader(); const parts: Uint8Array[] = []; let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) { await reader.cancel(); throw new Error("Files can be at most 5 MB."); }
      parts.push(value);
    }
    const out = new Uint8Array(total); let at = 0;
    for (const p of parts) { out.set(p, at); at += p.byteLength; }
    return out;
  }
  throw new Error("The link redirects too many times.");
}
