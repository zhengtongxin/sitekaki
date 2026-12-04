import { NextResponse } from "next/server";
import { rewriteSection } from "@/lib/ai";
import { BLOCK_MAP } from "@/lib/blocks";
import { allow, sameOrigin } from "@/lib/rateLimit";
import { aiTake, getSite } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { BlockType } from "@/lib/types";

export const maxDuration = 90;

/** The signed-in owner asks the AI to rewrite the wording of one section. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });
  const site = await getSite((await params).slug);
  if (!site) return NextResponse.json({ error: "not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const type = String(body?.type ?? "") as BlockType;
  const instruction = String(body?.instruction ?? "").trim().slice(0, 300);
  const data = body?.data;
  if (!BLOCK_MAP[type] || !instruction || !data || typeof data !== "object" || JSON.stringify(data).length > 60_000) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  if (!allow(`rewrite:${user.id}`, 6)) return NextResponse.json({ error: "busy" }, { status: 429 });
  // The lasting allowance (per minute and per day) is counted in the database.
  if (!(await aiTake())) return NextResponse.json({ error: "busy" }, { status: 429 });
  try {
    return NextResponse.json({ data: await rewriteSection(type, data, instruction, site.draft.name.en) });
  } catch (e) {
    console.error("ai rewrite failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
