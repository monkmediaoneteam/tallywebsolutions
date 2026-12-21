import { redirect } from "next/navigation";
import { adminSignInConfigured, signIn } from "@/lib/admin-auth";
import { STORE } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function AdminLogin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const message = error === "locked" ? "Too many wrong attempts. Wait an hour, then try again." : error ? "That email or password is not correct." : "";
  const configured = adminSignInConfigured();

  async function attempt(formData: FormData) {
    "use server";
    const result = await signIn(String(formData.get("email") || ""), String(formData.get("password") || ""));
    redirect(result === "ok" ? "/admin" : `/admin/login?error=${result}`);
  }

  return (
    // Own full-screen frame: the shared .wrap is full-width and left-aligned, which pinned this form to the top-left corner.
    <main className="grid min-h-[100svh] place-items-center bg-[var(--bg-2)] px-4 py-10 sm:py-16">
      <div className="w-full max-w-[420px] rounded-[var(--radius-3)] border border-[var(--line)] bg-[var(--bg)] p-6 shadow-[var(--shadow-e3)] sm:p-10">
      <div className="mb-6">
        <img src="/assets/tallysync-logo.png" alt={STORE.name} style={{ height: 42, width: "auto", objectFit: "contain" }} />
      </div>
      <h1 className="title title-lg mb-2">Admin sign in</h1>
      <hr className="gold-rule mb-8" />

      {!configured ? (
        <p className="text-[15px] leading-relaxed text-ink-soft">
          Administration is not configured on this deployment. Set ADMIN_EMAIL and ADMIN_PASSWORD in Vercel.
        </p>
      ) : (
        <form action={attempt}>
          <label className="field-label" htmlFor="email">
            Admin email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoFocus
            autoComplete="username"
            className="field-input"
            aria-describedby={error ? "login-error" : undefined}
          />
          <label className="field-label mt-5" htmlFor="password">
            Admin password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className="field-input"
          />
          {error && (
            <p id="login-error" role="alert" className="mt-3 text-sm text-danger">
              {message}
            </p>
          )}
          <button className="btn btn-primary mt-6 w-full justify-center" type="submit">
            Sign in
          </button>
          <p className="mt-4 text-[13px] text-ink-soft">
            Stays signed in on this browser for seven days.
          </p>
        </form>
      )}
      </div>
    </main>
  );
}
