import { COVER_WIDTHS } from "./cover-widths";

// Every next/image on the site goes through here (next.config images.loaderFile), never Vercel's image optimiser:
// its plan quota ran out and it answered 402, which left product covers blank. Uploaded covers are resized by their
// own route (?w=); anything else is served as it is.
export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  if (!/^\/api\/(product|book)-cover\//.test(src)) return src;
  return `${src}?w=${COVER_WIDTHS.find((w) => w >= width) ?? COVER_WIDTHS.at(-1)}`;
}
