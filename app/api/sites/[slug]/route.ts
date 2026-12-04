import { NextResponse } from "next/server";
import { deleteSite, saveDraft } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { parseDoc } from "@/lib/validate";
import { sameOrigin } from "@/lib/rateLimit";

type Ctx = { params: Promise<{ slug: string }> };
const denied = () => NextResponse.json({ error: "auth" }, { status: 401 });

export async function PUT(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  if (!(await currentUser())) return denied();
  const doc = parseDoc(await req.json().catch(() => null));
  if (!doc) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const ok = await saveDraft((await params).slug, doc);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}

export async function DELETE(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  if (!(await currentUser())) return denied();
  const ok = await deleteSite((await params).slug);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
