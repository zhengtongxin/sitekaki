import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { getSite, listLeads } from "@/lib/store";
import { pick } from "@/lib/types";
import { parseLang, ui, UI_COOKIE } from "@/lib/ui";
import UiLangToggle from "@/components/UiLangToggle";
import LeadReply from "@/components/LeadReply";

export const dynamic = "force-dynamic";

export default async function Enquiries({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await currentUser())) redirect("/login");
  const { slug } = await params;
  const site = await getSite(slug);
  if (!site) notFound();
  const lang = parseLang((await cookies()).get(UI_COOKIE)?.value);
  const leads = await listLeads(slug);
  const fmt = new Intl.DateTimeFormat(lang === "zh" ? "zh-SG" : "en-SG", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Singapore" });

  return (
    <div className="dash" lang={lang === "zh" ? "zh-Hans" : "en"}>
      <header className="dash-top">
        <div>
          <p><Link href="/">← {ui("back", lang)}</Link></p>
          <h1>{ui("enquiries", lang)} · {pick(site.draft.name, lang)}</h1>
        </div>
        <UiLangToggle lang={lang} />
      </header>
      {leads.length === 0 ? (
        <p className="empty">{ui("noEnquiries", lang)}</p>
      ) : (
        <div className="table-wrap">
          <table className="leads">
            <thead>
              <tr>
                <th>{ui("when", lang)}</th>
                <th>{ui("from", lang)}</th>
                <th>{ui("contact", lang)}</th>
                <th>{ui("message", lang)}</th>
                <th>{ui("lrCol", lang)}</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((x) => (
                <tr key={x.id}>
                  <td className="nowrap">{fmt.format(new Date(x.createdAt))}</td>
                  <td>{x.name}</td>
                  <td>{x.contact}</td>
                  <td className="pre">{x.message}</td>
                  <td className="lr-cell"><LeadReply slug={slug} id={x.id} contact={x.contact} lang={lang} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
