import { NextResponse, type NextRequest } from "next/server";

// Visitors who reach the store on its *.vercel.app address are sent to the real domain (NEXT_PUBLIC_SITE_URL),
// same path and query, with a permanent redirect. Only on the production deployment: preview deployments keep
// their own vercel.app address. /api is left alone so payment webhooks and cron jobs are never redirected.
export function proxy(request: NextRequest) {
  if (process.env.VERCEL_ENV !== "production") return NextResponse.next();
  const host = (request.headers.get("host") || "").toLowerCase();
  if (!host.endsWith(".vercel.app")) return NextResponse.next();
  let site: URL;
  try { site = new URL(process.env.NEXT_PUBLIC_SITE_URL || ""); } catch { return NextResponse.next(); }
  if (site.hostname.endsWith(".vercel.app") || site.hostname === host) return NextResponse.next();
  const target = new URL(request.nextUrl.pathname + request.nextUrl.search, site.origin);
  return NextResponse.redirect(target, 308);
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|robots.txt).*)"],
};
