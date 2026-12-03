import { NextResponse } from "next/server";
import { answer, Turn } from "@/lib/chat";
import { redact } from "@/lib/knowledge";
import { allow, clientIp } from "@/lib/rateLimit";
import { addLead, aiTake, chatTake, getPublished, getSite, logChat } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";

export const maxDuration = 30;

type Ctx = { params: Promise<{ slug: string }> };
const say = (lang: string, en: string, zh: string) => (lang === "zh" ? zh : en);

/**
 * A visitor asks the site's AI assistant a question.
 * With draft:true the signed-in owner tests their unpublished draft instead.
 */
export async function POST(req: Request, { params }: Ctx) {
  const { slug } = await params;
  const body = await req.json().catch(() => null);
  const lang = body?.lang === "zh" ? "zh" : "en";
  const question = String(body?.message ?? "").trim().slice(0, 500);
  if (!question) return NextResponse.json({ error: "empty" }, { status: 400 });

  // Browsers always send Origin on POST; refuse other websites driving this endpoint.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) {
    return NextResponse.json({ error: "origin" }, { status: 403 });
  }
  const ip = clientIp(req);
  const slow = () =>
    NextResponse.json({ reply: say(lang, "You're sending messages very quickly. Please wait a while and try again.", "您发送得太快了，请稍后再试。"), answered: true }, { status: 429 });
  if (!allow(`chat:${ip}`, 8)) return slow();

  const draft = body?.draft === true;
  if (draft && !(await currentUser())) return NextResponse.json({ error: "auth" }, { status: 401 });
  const doc = draft ? (await getSite(slug))?.draft : await getPublished(slug);
  if (!doc?.chat?.enabled) return NextResponse.json({ error: "not found" }, { status: 404 });

  // Testing a draft spends the owner's own AI allowance; visitors spend the site's.
  const taken = draft ? ((await aiTake()) ? "ok" : "ip") : await chatTake(slug, ip);
  if (taken === "ip") return slow();
  if (taken === "limit") {
    return NextResponse.json({
      reply: say(lang, "The assistant has reached today's message limit. Please contact us directly.", "助手已达到今日的消息上限。请直接联系我们。"),
      answered: false,
    });
  }

  // The browser sends the conversation so far, and a browser can send anything. Only the
  // visitor's own earlier messages are used: lines claiming to be the assistant's are
  // dropped, so nobody can script what the assistant "already said".
  const history: Turn[] = (Array.isArray(body?.history) ? body.history.slice(-12) : [])
    .filter((t: { role?: string }) => t?.role !== "assistant")
    .map((t: { text?: string }) => ({ role: "user" as const, text: String(t?.text ?? "").slice(0, 500) }))
    .filter((t: Turn) => t.text)
    .slice(-6);

  try {
    const { lead, ...result } = await answer(doc, question, history, lang);
    // A booking or contact request taken in chat lands in the owner's Enquiries, like the form.
    let state: "saved" | "failed" | "test" | undefined;
    if (lead) state = draft ? "test" : (await addLead({ slug, name: lead.name, contact: lead.contact, message: `[${lang === "zh" ? "聊天" : "Chat"}] ${lead.message}`, lang }, ip)) === "ok" ? "saved" : "failed";
    if (!draft) await logChat({ slug, question: redact(question), answer: redact(result.reply).slice(0, 4000), answered: result.answered, lang });
    return NextResponse.json({ ...result, ...(state ? { lead: state } : {}) });
  } catch (e) {
    console.error("chat failed", e instanceof Error ? e.message : e);
    return NextResponse.json({
      reply: say(lang, "Sorry, the assistant is unavailable right now. Please contact us directly.", "抱歉，助手暂时无法使用。请直接联系我们。"),
      answered: false,
    }, { status: 502 });
  }
}
