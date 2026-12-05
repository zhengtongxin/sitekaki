import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/supabase/server";

const RECOVER_COOKIE = "sk_recover";
/** Short-lived proof that this browser just came through a reset link; checked by /reset and /api/auth/password. */
const RESET_COOKIE = "sk_reset";

/**
 * Landing point for links in auth emails (sign-up confirmation and password
 * reset). `next` is never used as a redirect target: it is only compared with
 * the one allowed value, so the link cannot send anyone off-site.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const store = await cookies();
  // Set by the "forgot password" form; needed because "/" forwards only `code`.
  const recovering = store.get(RECOVER_COOKIE)?.value === "1";
  if (code) {
    const { error } = await (await db()).auth.exchangeCodeForSession(code);
    if (!error) {
      const toReset = url.searchParams.get("next") === "/reset" || recovering;
      if (recovering) store.delete(RECOVER_COOKIE);
      const res = NextResponse.redirect(new URL(toReset ? "/reset" : "/", url.origin));
      if (toReset) {
        res.cookies.set(RESET_COOKIE, "1", {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 600,
        });
      }
      return res;
    }
  }
  return NextResponse.redirect(new URL("/login?error=link", url.origin));
}
