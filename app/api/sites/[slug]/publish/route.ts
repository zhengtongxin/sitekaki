import { NextResponse } from "next/server";
import { getSite, setPublished } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { sameOrigin } from "@/lib/rateLimit";

type Ctx = { params: Promise<{ slug: string }> };

export async function POST(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  if (!(await currentUser())) return NextResponse.json({ error: "auth" }, { status: 401 });
  const { slug } = await params;
  if (!(await getSite(slug))) return NextResponse.json({ error: "not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const res = await setPublished(slug, body?.live !== false);
  if (res === "invalid") return NextResponse.json({ ok: false, error: "invalid" }, { status: 422 });
  return NextResponse.json({ ok: res === "ok" }, { status: res === "ok" ? 200 : 500 });
}
