import { NextResponse } from "next/server";
import { allow, sameOrigin } from "@/lib/rateLimit";
import { reviewSite } from "@/lib/review";
import { aiTake, getSite } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { parseDoc } from "@/lib/validate";

export const maxDuration = 60;

/** The signed-in owner asks the AI to read the site for problems before publishing. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });
  const site = await getSite((await params).slug);
  if (!site) return NextResponse.json({ error: "not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  // The browser's copy is newer than the saved one while edits are waiting to save.
  const doc = parseDoc(body?.doc) ?? site.draft;
  if (!allow(`check:${user.id}`, 6)) return NextResponse.json({ error: "busy" }, { status: 429 });
  // The lasting allowance (per minute and per day) is counted in the database.
  if (!(await aiTake())) return NextResponse.json({ error: "busy" }, { status: 429 });
  try {
    return NextResponse.json({ issues: await reviewSite(doc) });
  } catch (e) {
    console.error("site check failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
