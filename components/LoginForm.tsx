"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/client";
import { Lang } from "@/lib/types";
import { ui, UiKey } from "@/lib/ui";

export default function LoginForm({ lang, initialError }: { lang: Lang; initialError?: UiKey }) {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiKey | null>(initialError ?? null);
  const [notice, setNotice] = useState<UiKey | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const auth = browserDb().auth;
    if (mode === "forgot") {
      // Marks this browser as mid-recovery so /auth/callback sends it to /reset
      // even when the email link lands on "/" and loses the `next` parameter.
      document.cookie = `sk_recover=1; Max-Age=3600; Path=/; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
      // The result is ignored on purpose: the same notice shows whether or not
      // the email has an account, so the form cannot be used to probe for users.
      await auth
        .resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/callback?next=/reset` })
        .catch(() => undefined);
      setNotice("resetSent");
      setBusy(false);
      return;
    }
    // A stale recovery marker would misroute a later confirmation to /reset.
    document.cookie = `sk_recover=; Max-Age=0; Path=/; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
    if (mode === "in") {
      const { error } = await auth.signInWithPassword({ email, password });
      if (error) setError("errLogin");
      else {
        router.push("/");
        router.refresh();
        return;
      }
    } else {
      const { data, error } = await auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) setError("errSignup");
      else if (data.session) {
        router.push("/");
        router.refresh();
        return;
      } else {
        setNotice("checkEmail");
        setMode("in");
        setPassword("");
      }
    }
    setBusy(false);
  }

  const title = mode === "in" ? "signIn" : mode === "up" ? "signUp" : "resetTitle";
  const action = mode === "in" ? "signIn" : mode === "up" ? "signUp" : "sendResetLink";
  const go = (m: typeof mode) => {
    setMode(m);
    setError(null);
    setNotice(null);
  };

  return (
    <form onSubmit={submit}>
      <h1>{ui(title, lang)}</h1>
      {notice && <p className="notice" role="status">{ui(notice, lang)}</p>}
      <label>
        <span>{ui("email", lang)}</span>
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {mode !== "forgot" && (
        <label>
          <span>{ui("password", lang)}</span>
          <input
            type="password"
            required
            minLength={8}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === "up" && <small>{ui("passwordHint", lang)}</small>}
        </label>
      )}
      {error && <p className="form-error" role="alert">{ui(error, lang)}</p>}
      <button className="btn primary" disabled={busy}>{busy ? ui("working", lang) : ui(action, lang)}</button>
      {mode === "in" && (
        <button type="button" className="switch" onClick={() => go("forgot")}>
          {ui("forgotPassword", lang)}
        </button>
      )}
      <button type="button" className="switch" onClick={() => go(mode === "in" ? "up" : "in")}>
        {ui(mode === "in" ? "needAccount" : mode === "up" ? "haveAccount" : "backToSignIn", lang)}
      </button>
    </form>
  );
}
