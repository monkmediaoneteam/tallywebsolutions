"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

export default function CopyText({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="round-btn shrink-0" aria-label={done ? "Copied" : `Copy ${label}`} title={done ? "Copied" : "Copy"}
    onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => {})}>
    {done ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}</button>;
}
