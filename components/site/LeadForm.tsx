"use client";

import { useEffect, useRef, useState } from "react";
import { Lang } from "@/lib/types";
import { st } from "@/lib/siteText";

export default function LeadForm({ slug, lang, inert, personal }: { slug: string; lang: Lang; inert?: boolean; personal?: boolean }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed" | "busy">("idle");

  const doneRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (state === "sent") doneRef.current?.focus();
  }, [state]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inert) return;
    const form = e.currentTarget;
    const body = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setState("sending");
    try {
      const res = await fetch(`/api/sites/${slug}/leads`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, lang }),
      });
      if (res.status === 429) {
        setState("busy");
        return;
      }
      if (!res.ok) throw new Error();
      form.reset();
      setState("sent");
    } catch {
      setState("failed");
    }
  }

  if (state === "sent") return <p className="s-form-done" role="status" tabIndex={-1} ref={doneRef}>{st("sent", lang)}</p>;

  return (
    <form className="s-form" onSubmit={submit}>
      <label>
        <span>{st("name", lang)}</span>
        <input name="name" required maxLength={120} autoComplete="name" tabIndex={inert ? -1 : 0} />
      </label>
      <label>
        <span>{st("contact", lang)}</span>
        <input name="contact" required maxLength={160} autoComplete="off" inputMode="text" tabIndex={inert ? -1 : 0} />
      </label>
      <label>
        <span>{st(personal ? "messageMe" : "message", lang)}</span>
        <textarea name="message" rows={4} maxLength={2000} tabIndex={inert ? -1 : 0} />
      </label>
      <input name="website" className="s-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <button className="s-btn" type="submit" disabled={state === "sending"} tabIndex={inert ? -1 : 0}>
        {state === "sending" ? st("sending", lang) : st("send", lang)}
      </button>
      <p className="s-fine">{st(personal ? "consentMe" : "consent", lang)}</p>
      {state === "failed" && <p className="s-error" role="alert">{st("failed", lang)}</p>}
      {state === "busy" && <p className="s-error" role="alert">{st("busy", lang)}</p>}
    </form>
  );
}
