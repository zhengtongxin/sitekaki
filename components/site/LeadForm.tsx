"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Lang } from "@/lib/types";
import { st } from "@/lib/siteText";

const LIMITS = { name: 120, contact: 160, message: 2000 };
type Errs = { name?: string; contact?: string };

/** Lenient: an email-ish string, or a phone number with 7+ digits (allows + spaces dashes brackets dots). */
export function validContact(v: string): boolean {
  const t = v.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t)) return true;
  if (!/^[+\d][\d\s\-().]*$/.test(t.replace(/^\+/, "+"))) return false;
  return t.replace(/\D/g, "").length >= 7;
}

export default function LeadForm({ slug, lang, inert, draft, personal, whatsapp }: { slug: string; lang: Lang; inert?: boolean; /** owner draft preview: validate, but do not send */ draft?: boolean; personal?: boolean; /** ready-made wa.me link, offered if sending fails */ whatsapp?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "preview" | "failed" | "busy">("idle");
  const [vals, setVals] = useState({ name: "", contact: "", message: "" });
  const [errs, setErrs] = useState<Errs>({});
  const [sentTo, setSentTo] = useState("");
  const id = useId();

  const doneRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const contactRef = useRef<HTMLInputElement>(null);
  const msgRef = useRef<HTMLTextAreaElement>(null);
  const sending = useRef(false);

  useEffect(() => {
    if (state === "sent" || state === "preview") doneRef.current?.focus();
  }, [state]);

  useEffect(() => {
    const el = msgRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [vals.message, state]);

  const check = (k: "name" | "contact", v: string): string | undefined => {
    if (k === "name") return v.trim() ? undefined : st("nameErr", lang);
    if (!v.trim()) return st("contactMissing", lang);
    return validContact(v) ? undefined : st("contactErr", lang);
  };
  const blur = (k: "name" | "contact") => setErrs((e) => ({ ...e, [k]: check(k, vals[k]) }));
  const change = (k: keyof typeof vals, v: string) => {
    setVals((x) => ({ ...x, [k]: v }));
    if (k !== "message" && errs[k]) setErrs((e) => ({ ...e, [k]: check(k, v) }));
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inert || sending.current) return;
    const next: Errs = { name: check("name", vals.name), contact: check("contact", vals.contact) };
    setErrs(next);
    if (next.name) return nameRef.current?.focus();
    if (next.contact) return contactRef.current?.focus();
    if (draft) {
      setState("preview");
      return;
    }
    const body = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    sending.current = true;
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
      setSentTo(vals.contact.trim());
      setVals({ name: "", contact: "", message: "" });
      setErrs({});
      setState("sent");
    } catch {
      setState("failed");
    } finally {
      sending.current = false;
    }
  }

  if (state === "preview")
    return (
      <div className="s-form-done" role="status" tabIndex={-1} ref={doneRef}>
        <p>{st("draftNote", lang)}</p>
        <button className="s-btn" type="button" onClick={() => setState("idle")}>
          {st("draftBack", lang)}
        </button>
      </div>
    );

  if (state === "sent")
    return (
      <div className="s-form-done" role="status" tabIndex={-1} ref={doneRef}>
        <p>{st("sent", lang)}</p>
        {sentTo && <p className="s-next">{st("sentNext", lang)} {sentTo}</p>}
        <button className="s-btn" type="button" tabIndex={inert ? -1 : 0} onClick={() => setState("idle")}>
          {st("sentAnother", lang)}
        </button>
      </div>
    );

  const tab = inert ? -1 : 0;
  const left = LIMITS.message - vals.message.length;
  const sendingNow = state === "sending";

  return (
    <form className="s-form" onSubmit={submit} noValidate>
      <label className="s-field">
        <span>{st("name", lang)}</span>
        <input
          ref={nameRef}
          name="name"
          value={vals.name}
          onChange={(e) => change("name", e.target.value)}
          onBlur={() => blur("name")}
          required
          maxLength={LIMITS.name}
          autoComplete="name"
          aria-invalid={errs.name ? true : undefined}
          aria-describedby={errs.name ? `${id}-name` : undefined}
          tabIndex={tab}
        />
        {errs.name && <span className="s-field-err" id={`${id}-name`}>{errs.name}</span>}
      </label>
      <label className="s-field">
        <span>{st("contact", lang)}</span>
        <input
          ref={contactRef}
          name="contact"
          value={vals.contact}
          onChange={(e) => change("contact", e.target.value)}
          onBlur={() => blur("contact")}
          required
          maxLength={LIMITS.contact}
          autoComplete="off"
          inputMode="text"
          placeholder={st("contactHint", lang)}
          aria-invalid={errs.contact ? true : undefined}
          aria-describedby={errs.contact ? `${id}-contact` : undefined}
          tabIndex={tab}
        />
        {errs.contact && <span className="s-field-err" id={`${id}-contact`}>{errs.contact}</span>}
      </label>
      <label className="s-field">
        <span>{st(personal ? "messageMe" : "message", lang)}</span>
        <textarea
          ref={msgRef}
          name="message"
          rows={4}
          value={vals.message}
          onChange={(e) => change("message", e.target.value)}
          maxLength={LIMITS.message}
          aria-describedby={left <= 300 ? `${id}-count` : undefined}
          tabIndex={tab}
        />
        {left <= 300 && <span className="s-count" id={`${id}-count`}>{left} {st("charsLeft", lang)}</span>}
      </label>
      <input name="website" className="s-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <button className="s-btn" type="submit" disabled={sendingNow} aria-busy={sendingNow} tabIndex={tab}>
        {sendingNow ? st("sending", lang) : st("send", lang)}
      </button>
      <p className="s-fine">{st(personal ? "consentMe" : "consent", lang)}</p>
      {state === "failed" && <p className="s-error" role="alert">{st("failed", lang)} {st("retryHint", lang)}</p>}
      {state === "failed" && whatsapp && (
        <p>
          <a className="s-link" href={whatsapp} target="_blank" rel="noopener noreferrer" tabIndex={tab}>{st("waInstead", lang)}<span aria-hidden="true"> ↗</span></a>
        </p>
      )}
      {state === "busy" && <p className="s-error" role="alert">{st("busy", lang)}</p>}
    </form>
  );
}
