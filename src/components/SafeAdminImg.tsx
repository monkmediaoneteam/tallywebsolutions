"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

export default function SafeAdminImg({
  src,
  alt = "",
  className,
  style,
  fallback,
}: {
  src: string | null | undefined;
  alt?: string;
  className?: string;
  style?: CSSProperties;
  fallback: ReactNode;
}) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <>{fallback}</>;
  return <img src={src} alt={alt} className={className} style={style} onError={() => setBroken(true)} />;
}
