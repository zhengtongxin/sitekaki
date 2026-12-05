import { NextResponse } from "next/server";
import { copilot, CopilotTurn } from "@/lib/copilot";
import { allow, sameOrigin } from "@/lib/rateLimit";
import { aiTake, getSite, listChatLogs } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { parseDoc } from "@/lib/validate";

export const maxDuration = 90;

/**
 * The signed-in owner talks to the AI builder. It answers with a reply and a
 * list of changes; the browser applies them to the draft, which then autosaves.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });
  const { slug } = await params;
  const site = await getSite(slug);
  if (!site) return NextResponse.json({ error: "not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const message = String(body?.message ?? "").trim().slice(0, 4000);
  // The browser's copy is newer than the saved one while edits are waiting to save.
  const doc = parseDoc(body?.doc) ?? site.draft;
  const source = String(body?.source ?? "").trim().slice(0, 8000);
  if (!message) return NextResponse.json({ error: "empty" }, { status: 400 });
  const history: CopilotTurn[] = (Array.isArray(body?.history) ? body.history.slice(-10) : [])
    .map((t: { role?: string; text?: string }) => ({
      role: t?.role === "assistant" ? ("assistant" as const) : ("user" as const),
      text: String(t?.text ?? "").slice(0, 2000),
    }))
    .filter((t: CopilotTurn) => t.text);

  if (!allow(`copilot:${user.id}`, 10)) return NextResponse.json({ error: "busy" }, { status: 429 });
  // The lasting allowance (per minute and per day) is counted in the database.
  if (!(await aiTake())) return NextResponse.json({ error: "busy" }, { status: 429 });

  const logs = await listChatLogs(slug).catch(() => []);
  const gaps = [...new Set(logs.filter((x) => !x.answered).map((x) => x.question.trim().slice(0, 200)))].slice(0, 8);

  try {
    return NextResponse.json(await copilot(doc, history, message, gaps, source));
  } catch (e) {
    console.error("copilot failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
