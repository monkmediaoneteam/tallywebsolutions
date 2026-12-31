import { redirect } from "next/navigation";
import { adminSignInConfigured, isAdmin, signIn } from "@/lib/admin-auth";
import { STORE } from "@/lib/store";
import LoginForm, { type LoginState } from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in", robots: { index: false, follow: false } };

async function attempt(_previous: LoginState, form: FormData): Promise<LoginState> {
  "use server";
  const email = String(form.get("email") || "");
  const result = await signIn(email, String(form.get("password") || ""));
  if (result === "ok") redirect("/admin");
  return { email: email.slice(0, 256), error: result === "locked" ? "Too many wrong attempts. Wait an hour, then try again." : "That email or password is not correct." };
}

export default async function AdminLogin() {
  const configured = adminSignInConfigured();
  if (configured && await isAdmin()) redirect("/admin");
  return (
    // Own full-screen frame: the shared .wrap is full-width and left-aligned, which pinned this form to the top-left corner.
    <main className="grid min-h-[100svh] place-items-center bg-[var(--bg-2)] px-4 py-10 sm:py-16">
      <div className="w-full max-w-[420px] rounded-[var(--radius-3)] border border-[var(--line)] bg-[var(--bg)] p-6 shadow-[var(--shadow-e3)] sm:p-10">
        <div className="mb-6">
          <img src="/assets/tallysync-logo.png" alt={STORE.name} style={{ height: 42, width: "auto", objectFit: "contain" }} />
        </div>
        <h1 className="title title-lg mb-2">Admin sign in</h1>
        <hr className="gold-rule mb-8" />
        {configured ? <LoginForm action={attempt} />
          : <p className="text-[15px] leading-relaxed text-ink-soft">Admin sign-in has not been set up for this store yet. Contact whoever looks after the website.</p>}
      </div>
    </main>
  );
}
