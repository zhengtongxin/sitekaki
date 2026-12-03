import { NextResponse } from "next/server";
import { addLead } from "@/lib/store";

type Ctx = { params: Promise<{ slug: string }> };

/** Public: a visitor submits the enquiry form on a published site. */
export async function POST(req: Request, { params }: Ctx) {
  const { slug } = await params;
  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim().slice(0, 120);
  const contact = String(body?.contact ?? "").trim().slice(0, 160);
  const message = String(body?.message ?? "").trim().slice(0, 2000);
  // "website" is a hidden field real visitors never fill in.
  if (body?.website) return NextResponse.json({ ok: true });
  if (!name || !contact) return NextResponse.json({ error: "missing" }, { status: 400 });
  // The database rejects the row unless the site is published.
  const ok = await addLead({ slug, name, contact, message, lang: body?.lang === "zh" ? "zh" : "en" });
  return NextResponse.json({ ok }, { status: ok ? 201 : 404 });
}
