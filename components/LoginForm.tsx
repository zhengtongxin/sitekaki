"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/client";
import { Lang } from "@/lib/types";
import { ui, UiKey } from "@/lib/ui";

export default function LoginForm({ lang, initialError }: { lang: Lang; initialError?: UiKey }) {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiKey | null>(initialError ?? null);
  const [notice, setNotice] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(false);
    const auth = browserDb().auth;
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
        setNotice(true);
        setMode("in");
        setPassword("");
      }
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit}>
      <h1>{ui(mode === "in" ? "signIn" : "signUp", lang)}</h1>
      {notice && <p className="notice" role="status">{ui("checkEmail", lang)}</p>}
      <label>
        <span>{ui("email", lang)}</span>
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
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
      {error && <p className="form-error" role="alert">{ui(error, lang)}</p>}
      <button className="btn primary" disabled={busy}>{busy ? ui("working", lang) : ui(mode === "in" ? "signIn" : "signUp", lang)}</button>
      <button type="button" className="switch" onClick={() => { setMode(mode === "in" ? "up" : "in"); setError(null); }}>
        {ui(mode === "in" ? "needAccount" : "haveAccount", lang)}
      </button>
    </form>
  );
}
