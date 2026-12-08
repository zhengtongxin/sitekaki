"use client";

import { useEffect, useRef, useState } from "react";
import { Lang, waLink } from "@/lib/types";
import { ui } from "@/lib/ui";
import Icon from "./Icon";

/** A Singapore mobile or landline written without a country code gets +65. */
function waNumber(contact: string): string | null {
  if (contact.includes("@")) return null;
  const d = contact.replace(/\D/g, "");
  if (/^[689]\d{7}$/.test(d)) return `65${d}`;
  return d.length >= 10 && d.length <= 15 ? d : null;
}

/** The AI drafts a reply to one enquiry; the owner edits it and sends it themself. */
export default function LeadReply({ slug, id, contact, lang }: { slug: string; id: string; contact: string; lang: Lang }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "failed" | "limit">("idle");
  const [copied, setCopied] = useState(false);
  const number = waNumber(contact);
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.trim()) ? contact.trim() : null;
  const open = /\[[^\]\n]+\]/.test(draft ?? "");
  // The "Draft" button goes away when the draft arrives: move focus to the draft instead of losing it.
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const hasDraft = draft !== null;
  useEffect(() => {
    if (hasDraft) boxRef.current?.focus();
  }, [hasDraft]);

  async function write() {
    setState("busy");
    try {
      const res = await fetch(`/api/sites/${slug}/leads/reply`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.status === 429) return setState("limit");
      if (!res.ok) throw new Error();
      setDraft((await res.json()).draft);
      setState("idle");
    } catch {
      setState("failed");
    }
  }

  if (draft === null) {
    return (
      <div className="lr">
        <button type="button" className="btn small lr-go" disabled={state === "busy"} onClick={write}>
          <Icon name="spark" size={13} /> {ui(state === "busy" ? "lrBusy" : "lrDraft", lang)}
        </button>
        {state === "failed" && <p className="lr-warn" role="alert">{ui("cpFailed", lang)}</p>}
        {state === "limit" && <p className="lr-warn" role="alert">{ui("cpBusy", lang)}</p>}
      </div>
    );
  }

  return (
    <div className="lr">
      <label className="sr-only" htmlFor={`lr-${id}`}>{ui("lrLabel", lang)}</label>
      <textarea ref={boxRef} id={`lr-${id}`} aria-describedby={open ? `lr-${id}-fill` : undefined} rows={6} value={draft} maxLength={1500} onChange={(e) => setDraft(e.target.value)} />
      {open && <p className="lr-warn" id={`lr-${id}-fill`}>{ui("lrFill", lang)}</p>}
      <div className="lr-acts">
        {number && (
          <a className="btn small primary" href={waLink(number, draft)} target="_blank" rel="noopener noreferrer">{ui("lrWa", lang)}</a>
        )}
        {email && (
          <a className="btn small primary" href={`mailto:${email}?body=${encodeURIComponent(draft)}`}>{ui("lrMail", lang)}</a>
        )}
        <button
          type="button"
          className="btn small"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(draft);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            } catch {}
          }}
        >
          {ui(copied ? "lrCopied" : "lrCopy", lang)}
        </button>
        <button type="button" className="btn small quiet" disabled={state === "busy"} onClick={write}>{ui(state === "busy" ? "lrBusy" : "lrAgain", lang)}</button>
      </div>
      <p className="sr-only" role="status">{copied ? ui("lrCopied", lang) : ""}</p>
      <p className="lr-note">{ui("lrNote", lang)}</p>
    </div>
  );
}
