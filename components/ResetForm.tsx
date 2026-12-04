"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lang } from "@/lib/types";
import { ui, UiKey } from "@/lib/ui";

export default function ResetForm({ lang }: { lang: Lang }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiKey | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("passwordHint");
    if (password !== confirm) return setError("errMismatch");
    setBusy(true);
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    }).catch(() => null);
    if (!res?.ok) {
      // 400 is a password the server refused; 403 (reset window passed or never opened) and anything else get the reset advice.
      setError(res?.status === 400 ? "passwordHint" : "errReset");
      setBusy(false);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <form onSubmit={submit}>
      <h1>{ui("newPasswordTitle", lang)}</h1>
      <label>
        <span>{ui("newPassword", lang)}</span>
        <input
          type="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          value={password}
          aria-invalid={error === "passwordHint" || undefined}
          onChange={(e) => setPassword(e.target.value)}
        />
        <small>{ui("passwordHint", lang)}</small>
      </label>
      <label>
        <span>{ui("confirmPassword", lang)}</span>
        <input
          type="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          value={confirm}
          aria-invalid={error === "errMismatch" || undefined}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </label>
      {error && <p className="form-error" role="alert">{ui(error, lang)}</p>}
      <button className="btn primary" disabled={busy}>{busy ? ui("working", lang) : ui("savePassword", lang)}</button>
    </form>
  );
}
