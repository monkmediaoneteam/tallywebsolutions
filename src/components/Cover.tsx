import Image from "next/image";
import ProductCover from "./ProductCover";

// Sizing goes through src/lib/image-loader.ts (set in next.config): uploaded covers are resized by their own route.
export default function Cover({ src, title, sizes, priority, className }: { src: string | null; title: string; sizes: string; priority?: boolean; className?: string }) {
  if (!src) return <ProductCover title={title} className={className} />;
  return <Image src={src} alt={`Cover of ${title}`} width={800} height={600} sizes={sizes} preload={priority}
    unoptimized={src.startsWith("data:")} className={className} />;
}
