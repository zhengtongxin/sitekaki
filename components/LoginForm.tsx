"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/client";
import { Lang } from "@/lib/types";
import { ui, UiKey } from "@/lib/ui";

const toggleStyle: React.CSSProperties = {
  position: "absolute",
  top: "50%",
  right: 6,
  transform: "translateY(-50%)",
  background: "none",
  border: 0,
  padding: "4px 8px",
  borderRadius: 6,
  color: "var(--brand)",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 600,
};

/** Password input with an inline show/hide button; shared with ResetForm. */
export function PasswordField({
  id,
  name,
  label,
  lang,
  value,
  onChange,
  autoComplete,
  describedBy,
  invalid,
  maxLength,
}: {
  id: string;
  name: string;
  label: string;
  lang: Lang;
  value: string;
  onChange: (v: string) => void;
  autoComplete: "current-password" | "new-password";
  describedBy?: string;
  invalid?: boolean;
  maxLength?: number;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div style={{ display: "grid", gap: 5, fontWeight: 600, fontSize: 14 }}>
      <label htmlFor={id}>{label}</label>
      <div style={{ position: "relative" }}>
        <input
          id={id}
          name={name}
          type={shown ? "text" : "password"}
          required
          minLength={8}
          maxLength={maxLength}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          onChange={(e) => onChange(e.target.value)}
          style={{ paddingRight: lang === "zh" ? 74 : 84 }}
        />
        <button
          type="button"
          style={toggleStyle}
          aria-pressed={shown}
          aria-controls={id}
          aria-label={ui(shown ? "hidePassword" : "showPassword", lang)}
          onClick={() => setShown((v) => !v)}
        >
          {ui(shown ? "hidePassword" : "showPassword", lang)}
        </button>
      </div>
    </div>
  );
}

export default function LoginForm({ lang, initialError }: { lang: Lang; initialError?: UiKey }) {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiKey | null>(initialError ?? null);
  const [notice, setNotice] = useState<UiKey | null>(null);
  const busyRef = useRef(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const failed = useRef(false);

  // After a failed attempt, move focus to the message so it is read out.
  useEffect(() => {
    if (error && failed.current) errorRef.current?.focus();
  }, [error]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busyRef.current) return;
    busyRef.current = true;
    failed.current = true;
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
      busyRef.current = false;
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
    busyRef.current = false;
      setBusy(false);
  }

  const title = mode === "in" ? "signIn" : mode === "up" ? "signUp" : "resetTitle";
  const action = mode === "in" ? "signIn" : mode === "up" ? "signUp" : "sendResetLink";
  const go = (m: typeof mode) => {
    setMode(m);
    setError(null);
    setNotice(null);
    failed.current = false;
    // Email is kept in state; just move focus to the first field.
    requestAnimationFrame(() => emailRef.current?.focus());
  };

  return (
    <form onSubmit={submit} aria-busy={busy} aria-labelledby="auth-title">
      <h2 id="auth-title">{ui(title, lang)}</h2>
      {notice && <p className="notice" role="status">{ui(notice, lang)}</p>}
      <label>
        <span>{ui("email", lang)}</span>
        <input
          ref={emailRef}
          id="login-email"
          name="email"
          type="email"
          inputMode="email"
          required
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      {mode !== "forgot" && (
        <>
          <PasswordField
            id="login-password"
            name="password"
            label={ui("password", lang)}
            lang={lang}
            value={password}
            onChange={setPassword}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            describedBy={mode === "up" ? "login-password-hint" : undefined}
          />
          {mode === "up" && (
            <small id="login-password-hint" style={{ marginTop: -8 }}>{ui("passwordHint", lang)}</small>
          )}
        </>
      )}
      {error && <p ref={errorRef} tabIndex={-1} className="form-error" role="alert" style={{ outline: "none" }}>{ui(error, lang)}</p>}
      <button type="submit" className="btn primary" disabled={busy}>{busy ? ui("working", lang) : ui(action, lang)}</button>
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
