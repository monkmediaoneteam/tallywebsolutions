import ProductCover from "./ProductCover";
import SafeCoverImage from "./SafeCoverImage";

// Sizing goes through src/lib/image-loader.ts (set in next.config): uploaded covers are resized by their own route.
export default function Cover({ src, title, sizes, priority, className }: { src: string | null; title: string; sizes: string; priority?: boolean; className?: string }) {
  if (!src) return <ProductCover title={title} className={className} />;
  return <SafeCoverImage src={src} title={title} sizes={sizes} priority={priority} className={className} />;
}
