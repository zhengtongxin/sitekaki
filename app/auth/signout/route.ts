import { NextResponse } from "next/server";
import { db } from "@/lib/supabase/server";

export async function POST(req: Request) {
  await (await db()).auth.signOut();
  return NextResponse.redirect(new URL("/login", req.url), { status: 303 });
}
