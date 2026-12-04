import { NextResponse } from "next/server";
import { sameOrigin } from "@/lib/rateLimit";
import { deleteLead } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The signed-in owner deletes one enquiry. Row-level security limits it to their own sites. */
export async function DELETE(req: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  if (!(await currentUser())) return NextResponse.json({ error: "auth" }, { status: 401 });
  const { slug, id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const ok = await deleteLead(slug, id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
