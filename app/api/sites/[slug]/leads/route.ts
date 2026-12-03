import { NextResponse } from "next/server";
import { allow, clientIp } from "@/lib/rateLimit";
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
  // Browsers always send Origin on POST; refuse other websites driving this endpoint.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return NextResponse.json({ error: "origin" }, { status: 403 });
  const ip = clientIp(req);
  if (!allow(`lead:${ip}`, 3)) return NextResponse.json({ error: "busy" }, { status: 429 });
  const res = await addLead({ slug, name, contact, message, lang: body?.lang === "zh" ? "zh" : "en" }, ip);
  if (res === "ip" || res === "limit") return NextResponse.json({ error: "busy" }, { status: 429 });
  return NextResponse.json({ ok: res === "ok" }, { status: res === "ok" ? 201 : 404 });
}
