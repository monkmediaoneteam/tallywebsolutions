import { COVER_WIDTHS } from "./cover-widths";
import { optimizeCloudinaryUrl } from "./cloudinary-assets";

// Every next/image on the site goes through here (next.config images.loaderFile), never Vercel's image optimiser:
// its plan quota ran out and it answered 402, which left product covers blank.
// Cloudinary URLs are auto-optimised (f_auto, q_auto, w_<width>); uploaded covers use ?w=; anything else is served as is.
export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  const targetWidth = COVER_WIDTHS.find((w) => w >= width) ?? COVER_WIDTHS.at(-1);
  if (src.startsWith("https://res.cloudinary.com/")) {
    return optimizeCloudinaryUrl(src, targetWidth);
  }
  if (!/^\/api\/((product|book)-cover|media)\//.test(src)) return src;
  return `${src}?w=${targetWidth}`;
}
