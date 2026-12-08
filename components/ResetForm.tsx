"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Lang } from "@/lib/types";
import { ui, UiKey } from "@/lib/ui";
import { PasswordField } from "@/components/LoginForm";

export default function ResetForm({ lang }: { lang: Lang }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiKey | null>(null);

  const busyRef = useRef(false);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busyRef.current) return;
    setError(null);
    if (password.length < 8) return setError("passwordHint");
    if (password !== confirm) return setError("errMismatch");
    busyRef.current = true;
    setBusy(true);
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    }).catch(() => null);
    if (!res?.ok) {
      // 400 is a password the server refused; 403 (reset window passed or never opened) and anything else get the reset advice.
      setError(res?.status === 400 ? "passwordHint" : "errReset");
      busyRef.current = false;
      setBusy(false);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <form onSubmit={submit} aria-busy={busy}>
      <h1>{ui("newPasswordTitle", lang)}</h1>
      <PasswordField
        id="reset-password"
        name="new-password"
        label={ui("newPassword", lang)}
        lang={lang}
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        maxLength={72}
        describedBy="reset-password-hint"
        invalid={error === "passwordHint"}
      />
      <small id="reset-password-hint" style={{ marginTop: -8 }}>{ui("passwordHint", lang)}</small>
      <PasswordField
        id="reset-confirm"
        name="confirm-password"
        label={ui("confirmPassword", lang)}
        lang={lang}
        value={confirm}
        onChange={setConfirm}
        autoComplete="new-password"
        maxLength={72}
        invalid={error === "errMismatch"}
      />
      {error && <p ref={errorRef} tabIndex={-1} className="form-error" role="alert" style={{ outline: "none" }}>{ui(error, lang)}</p>}
      <button type="submit" className="btn primary" disabled={busy}>{busy ? ui("working", lang) : ui("savePassword", lang)}</button>
    </form>
  );
}
