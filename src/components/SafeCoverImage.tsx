"use client";

import Image from "next/image";
import { useState } from "react";
import ProductCover from "./ProductCover";

export default function SafeCoverImage({ src, title, sizes, priority, className }: {
  src: string; title: string; sizes: string; priority?: boolean; className?: string;
}) {
  const [broken, setBroken] = useState(false);
  if (broken) return <ProductCover title={title} className={className} />;
  return <Image src={src} alt={`Cover of ${title}`} width={800} height={600} sizes={sizes} preload={priority}
    unoptimized={src.startsWith("data:")} className={className} onError={() => setBroken(true)} />;
}
