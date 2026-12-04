import { NextResponse } from "next/server";
import { db } from "@/lib/supabase/server";
import { sameOrigin } from "@/lib/rateLimit";

export async function POST(req: Request) {
  if (!sameOrigin(req)) {
    return NextResponse.redirect(new URL("/", req.url), { status: 303 });
  }
  await (await db()).auth.signOut();
  return NextResponse.redirect(new URL("/login", req.url), { status: 303 });
}
