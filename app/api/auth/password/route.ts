import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/supabase/server";
import { sameOrigin } from "@/lib/rateLimit";

/** Set by /auth/callback after a reset link (10 minutes). */
const RESET_COOKIE = "sk_reset";
/** How recent the sign-in behind a password change must be. */
const FRESH_SECONDS = 15 * 60;

type Amr = { method?: string; timestamp?: number } | string;

/**
 * True when the session's verified token shows a recent recovery or sign-in.
 * A `recovery` entry counts unless its timestamp is stale; otherwise the newest
 * timestamped entry must be within the window. Anything unreadable fails closed.
 */
function freshRecovery(amr: unknown, now = Math.floor(Date.now() / 1000)): boolean {
  if (!Array.isArray(amr)) return false;
  const fresh = (t: unknown) => typeof t === "number" && now - t <= FRESH_SECONDS && t <= now + 60;
  let newest: number | undefined;
  for (const e of amr as Amr[]) {
    if (typeof e === "string") {
      if (e === "recovery") return true;
      continue;
    }
    if (e?.method === "recovery" && (e.timestamp === undefined || fresh(e.timestamp))) return true;
    if (typeof e?.timestamp === "number" && (newest === undefined || e.timestamp > newest)) newest = e.timestamp;
  }
  return newest !== undefined && fresh(newest);
}

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("origin", 403);
  const supa = await db();
  const { data: userData } = await supa.auth.getUser();
  if (!userData?.user) return fail("auth", 401);
  if ((await cookies()).get(RESET_COOKIE)?.value !== "1") return fail("reset", 403);
  const body = await req.json().catch(() => null);
  const password = body?.password;
  if (typeof password !== "string" || password.length < 8 || password.length > 72) return fail("password", 400);
  const { data: claimData, error: claimError } = await supa.auth.getClaims();
  if (claimError || !claimData || claimData.claims.sub !== userData.user.id || !freshRecovery(claimData.claims.amr)) {
    return fail("stale", 403);
  }
  const { error } = await supa.auth.updateUser({ password });
  if (error) return fail("update", 422);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(RESET_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 });
  return res;
}
