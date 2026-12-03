import { NextResponse } from "next/server";
import { createSite, listSites } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { blankDoc, demoDoc, starterDoc } from "@/lib/seed";
import { RESERVED_SLUGS, SLUG_RE } from "@/lib/types";

const MAX_SITES = 10;

export async function POST(req: Request) {
  if (!(await currentUser())) return NextResponse.json({ error: "auth" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim().slice(0, 80);
  const slug = String(body?.slug ?? "").trim().toLowerCase();
  if (!name) return NextResponse.json({ error: "name" }, { status: 400 });
  if (!SLUG_RE.test(slug) || RESERVED_SLUGS.includes(slug)) return NextResponse.json({ error: "slug" }, { status: 400 });
  if ((await listSites()).length >= MAX_SITES) return NextResponse.json({ error: "limit" }, { status: 400 });
  const doc = body?.template === "blank" ? blankDoc(name) : body?.template === "demo" ? demoDoc(name) : starterDoc(name);
  const result = await createSite(slug, doc);
  if (result === "taken") return NextResponse.json({ error: "taken" }, { status: 409 });
  if (result === "error") return NextResponse.json({ error: "failed" }, { status: 500 });
  return NextResponse.json({ slug }, { status: 201 });
}
