import { NextResponse } from "next/server";
import { allow, sameOrigin } from "@/lib/rateLimit";
import { draftReply } from "@/lib/replyDraft";
import { aiTake, getSite, listLeads } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";

export const maxDuration = 60;

/** The signed-in owner asks the AI to draft a reply to one enquiry. Nothing is sent. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });
  const { slug } = await params;
  const site = await getSite(slug);
  if (!site) return NextResponse.json({ error: "not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const id = String(body?.id ?? "").trim();
  if (!id) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const lead = (await listLeads(slug)).find((x) => x.id === id);
  if (!lead) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (!allow(`reply:${user.id}`, 10)) return NextResponse.json({ error: "busy" }, { status: 429 });
  // The lasting allowance (per minute and per day) is counted in the database.
  if (!(await aiTake())) return NextResponse.json({ error: "busy" }, { status: 429 });
  try {
    // Customers see the published site, so answer from it when there is one.
    return NextResponse.json({ draft: await draftReply(site.published ?? site.draft, lead) });
  } catch (e) {
    console.error("reply draft failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
