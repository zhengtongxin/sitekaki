import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { getSite, listLeads } from "@/lib/store";
import { pick } from "@/lib/types";
import { parseLang, UI_COOKIE } from "@/lib/ui";
import EnquiriesView from "@/components/EnquiriesView";

export const dynamic = "force-dynamic";

export default async function Enquiries({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await currentUser())) redirect("/login");
  const { slug } = await params;
  const site = await getSite(slug);
  if (!site) notFound();
  const lang = parseLang((await cookies()).get(UI_COOKIE)?.value);
  const leads = await listLeads(slug);
  return (
    <EnquiriesView
      slug={slug}
      siteName={pick(site.draft.name, lang)}
      lang={lang}
      now={new Date().toISOString()}
      leads={leads.map((x) => ({ id: x.id, name: x.name, contact: x.contact, message: x.message, lang: x.lang, createdAt: x.createdAt }))}
    />
  );
}
