import { NextResponse } from "next/server";
import { getSite, setPublished } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";

type Ctx = { params: Promise<{ slug: string }> };

export async function POST(req: Request, { params }: Ctx) {
  if (!(await currentUser())) return NextResponse.json({ error: "auth" }, { status: 401 });
  const { slug } = await params;
  if (!(await getSite(slug))) return NextResponse.json({ error: "not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const ok = await setPublished(slug, body?.live !== false);
  return NextResponse.json({ ok }, { status: ok ? 200 : 500 });
}
