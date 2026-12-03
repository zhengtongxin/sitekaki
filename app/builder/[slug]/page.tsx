import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { getSite } from "@/lib/store";
import { parseLang, UI_COOKIE } from "@/lib/ui";
import Builder from "@/components/builder/Builder";

export const dynamic = "force-dynamic";

export default async function BuilderPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ai?: string }> }) {
  if (!(await currentUser())) redirect("/login");
  const site = await getSite((await params).slug);
  if (!site) notFound();
  const lang = parseLang((await cookies()).get(UI_COOKIE)?.value);
  const host = (await headers()).get("host") ?? "localhost:3000";
  return <Builder site={site} uiLang={lang} host={host} aiFellBack={(await searchParams).ai === "0"} />;
}
