"use client";

import { useActionState } from "react";
import PasswordField from "@/components/PasswordField";

export type LoginState = { error: string; email: string };

// A wrong attempt stays on the page: the email is kept and only the password is typed again.
export default function LoginForm({ action }: { action: (previous: LoginState, form: FormData) => Promise<LoginState> }) {
  const [state, submit, busy] = useActionState(action, { error: "", email: "" });
  return <form action={submit}>
    <label className="field-label" htmlFor="email">Admin email</label>
    <input key={state.email} id="email" name="email" type="email" required autoFocus={!state.email} autoComplete="username" className="field-input"
      defaultValue={state.email} aria-describedby={state.error ? "login-error" : undefined} />
    <label className="field-label mt-5" htmlFor="password">Admin password</label>
    <PasswordField id="password" name="password" required autoComplete="current-password" maxLength={256}
      aria-invalid={state.error ? true : undefined} aria-describedby={state.error ? "login-error" : undefined} />
    {state.error && <p id="login-error" role="alert" className="mt-3 text-sm text-danger">{state.error}</p>}
    <button className="btn btn-primary mt-6 w-full justify-center" type="submit" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
    <p className="mt-4 text-[13px] text-ink-soft">Stays signed in on this browser for seven days.</p>
  </form>;
}
