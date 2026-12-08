import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { getSite, listChatLogs } from "@/lib/store";
import { pick } from "@/lib/types";
import { parseLang, UI_COOKIE } from "@/lib/ui";
import ChatsView from "@/components/ChatsView";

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
  const logs = await listChatLogs(slug);
  return (
    <ChatsView
      slug={slug}
      siteName={pick(site.draft.name, lang)}
      lang={lang}
      now={new Date().toISOString()}
      initialGaps={gapsOnly}
      logs={logs.map((x) => ({ id: x.id, question: x.question, answer: x.answer, answered: x.answered, lang: x.lang, createdAt: x.createdAt }))}
    />
  );
}
