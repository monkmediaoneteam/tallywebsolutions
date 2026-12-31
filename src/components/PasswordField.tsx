"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

/** A password box with a Show/Hide button. */
export default function PasswordField({ className = "field-input", ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [shown, setShown] = useState(false);
  return <span className="password-field">
    <input {...props} type={shown ? "text" : "password"} className={className} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
    <button type="button" onClick={() => setShown((v) => !v)} aria-label={shown ? "Hide what you typed" : "Show what you typed"} title={shown ? "Hide" : "Show"} aria-controls={props.id}>
      {shown ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}</button>
  </span>;
}
