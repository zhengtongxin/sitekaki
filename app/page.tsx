// Owner-app styles (the root layout only loads app/base.css); before any component import so the order matches.
import "./globals.css";
import "./site.css";
import "./status.css";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { countLeads, listSites } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { parseLang, UI_COOKIE } from "@/lib/ui";
import DashboardView from "@/components/DashboardView";
import OwnerTheme, { ownerViewport } from "./_owner/theme";

export const dynamic = "force-dynamic";
export const viewport = ownerViewport;

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ code?: string; error?: string; error_code?: string }> }) {
  // A confirmation email may land here instead of /auth/callback.
  const { code, error, error_code } = await searchParams;
  // Expired/invalid email links fall back to the Site URL with these params.
  if (error || error_code) redirect("/login?error=link");
  if (code) redirect(`/auth/callback?code=${encodeURIComponent(code)}`);

  const user = await currentUser();
  if (!user) redirect("/login");

  const lang = parseLang((await cookies()).get(UI_COOKIE)?.value);
  const host = (await headers()).get("host") ?? "localhost:3000";
  const sites = await listSites();
  const leads = await countLeads(sites.map((x) => x.slug));

  return (
    <>
      <OwnerTheme />
      <DashboardView sites={sites} leads={leads} email={user.email ?? ""} host={host} lang={lang} />
    </>
  );
}
