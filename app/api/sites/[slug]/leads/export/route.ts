import { NextResponse } from "next/server";
import { getSite, listLeads } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";

type Ctx = { params: Promise<{ slug: string }> };

const cell = (v: unknown): string => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(_req: Request, { params }: Ctx) {
  if (!(await currentUser())) return NextResponse.json({ error: "auth" }, { status: 401 });
  const { slug } = await params;
  if (!(await getSite(slug))) return NextResponse.json({ error: "not found" }, { status: 404 });
  const leads = await listLeads(slug);
  const rows = [
    ["when", "name", "contact", "message", "lang"],
    ...leads.map((l) => [l.createdAt, l.name, l.contact, l.message, l.lang]),
  ];
  const body = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-enquiries.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
