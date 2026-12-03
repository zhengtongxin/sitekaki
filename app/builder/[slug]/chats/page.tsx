import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { getSite, listChatLogs } from "@/lib/store";
import { pick } from "@/lib/types";
import { parseLang, ui, UI_COOKIE } from "@/lib/ui";
import UiLangToggle from "@/components/UiLangToggle";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ gaps?: string }> };

/** The owner's review queue: what visitors asked, and where the assistant had no answer. */
export default async function Chats({ params, searchParams }: Props) {
  if (!(await currentUser())) redirect("/login");
  const { slug } = await params;
  const site = await getSite(slug);
  if (!site) notFound();
  const lang = parseLang((await cookies()).get(UI_COOKIE)?.value);
  const gapsOnly = (await searchParams).gaps === "1";
  const all = await listChatLogs(slug);
  const logs = gapsOnly ? all.filter((x) => !x.answered) : all;
  const gaps = all.filter((x) => !x.answered).length;
  const fmt = new Intl.DateTimeFormat(lang === "zh" ? "zh-SG" : "en-SG", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Singapore" });

  return (
    <div className="dash" lang={lang === "zh" ? "zh-Hans" : "en"}>
      <header className="dash-top">
        <div>
          <p><Link href={`/builder/${slug}`}>← {pick(site.draft.name, lang)}</Link></p>
          <h1>{ui("chats", lang)}</h1>
          <p className="muted">{ui("chatsIntro", lang)}</p>
        </div>
        <UiLangToggle lang={lang} />
      </header>
      <nav className="tabs" aria-label={ui("chats", lang)}>
        <Link className="btn" aria-current={!gapsOnly ? "page" : undefined} href={`/builder/${slug}/chats`}>
          {ui("showAll", lang)} ({all.length})
        </Link>
        <Link className="btn" aria-current={gapsOnly ? "page" : undefined} href={`/builder/${slug}/chats?gaps=1`}>
          {ui("onlyGaps", lang)} ({gaps})
        </Link>
      </nav>
      {logs.length === 0 ? (
        <p className="empty">{ui("noChats", lang)}</p>
      ) : (
        <div className="table-wrap">
          <table className="leads">
            <thead>
              <tr>
                <th>{ui("when", lang)}</th>
                <th>{ui("question", lang)}</th>
                <th>{ui("answerCol", lang)}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {logs.map((x) => (
                <tr key={x.id}>
                  <td className="nowrap">{fmt.format(new Date(x.createdAt))}</td>
                  <td className="pre q">{x.question}</td>
                  <td className="pre">{x.answer}</td>
                  <td className="nowrap">
                    <span className={`pill ${x.answered ? "ok" : "warn"}`}>{ui(x.answered ? "answeredOk" : "unanswered", lang)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
