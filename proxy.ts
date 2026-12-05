import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * 1. Tenant routing. A request to <slug>.<root domain> is served that
 *    tenant's published site, e.g. tembusu.localhost:3000 -> /s/tembusu.
 * 2. On the platform's own domain, keeps the owner's login session fresh.
 */
const ROOT = (process.env.ROOT_DOMAIN || process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost").trim().toLowerCase();

export async function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase().split(":")[0];
  const sub = host.endsWith("." + ROOT) ? host.slice(0, -ROOT.length - 1) : "";

  if (sub && sub !== "www" && !sub.includes(".")) {
    const url = req.nextUrl.clone();
    if (url.pathname === "/") {
      url.pathname = `/s/${sub}`;
      return NextResponse.rewrite(url);
    }
    // Crawlers ask every host for robots.txt; it points them at the platform
    // sitemap, which lists this subdomain. The sitemap itself stays on the root.
    if (url.pathname === "/robots.txt") return NextResponse.next();
    // The builder and dashboard live on the root domain only.
    return new NextResponse("Not found", { status: 404 });
  }

  // Crawler files need no login session.
  if (req.nextUrl.pathname === "/robots.txt" || req.nextUrl.pathname === "/sitemap.xml") return NextResponse.next();

  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser();
  return res;
}

export const config = {
  // Published sites (/s/...) and static files need neither step.
  matcher: ["/((?!_next/|api/sites/[^/]+/(?:leads|chat)|s/|demo/|favicon.ico).*)"],
};
