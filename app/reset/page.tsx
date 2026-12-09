import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { parseLang, ui, UI_COOKIE } from "@/lib/ui";
import UiLangToggle from "@/components/UiLangToggle";
import ThemeToggle from "@/components/ThemeToggle";
import ResetForm from "@/components/ResetForm";

export const dynamic = "force-dynamic";

/** Set by /auth/callback after a reset link; also checked by /api/auth/password. */
const RESET_COOKIE = "sk_reset";

/** Reached from the password-reset email via /auth/callback, which signs the user in first. */
export default async function Reset() {
  if (!(await currentUser())) redirect("/login");
  const store = await cookies();
  // Only a browser that just came through a reset link may set a new password here.
  if (store.get(RESET_COOKIE)?.value !== "1") redirect("/");
  const lang = parseLang(store.get(UI_COOKIE)?.value);
  return (
    <main className="land" lang={lang === "zh" ? "zh-Hans" : "en"}>
      <section className="land-pitch">
        <p className="logo">{ui("product", lang)}</p>
      </section>
      <section className="land-form">
        <div className="auth">
          <div className="auth-top">
            <UiLangToggle lang={lang} />
            <ThemeToggle lang={lang} />
          </div>
          <ResetForm lang={lang} />
          <p className="note"><a href="/login">{ui("backToSignIn", lang)}</a></p>
        </div>
      </section>
    </main>
  );
}
