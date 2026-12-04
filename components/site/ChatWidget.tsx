"use client";

import { useEffect, useRef, useState } from "react";
import { Lang } from "@/lib/types";
import { st } from "@/lib/siteText";
import { linkify } from "@/lib/linkify";

interface Msg {
  role: "user" | "assistant";
  text: string;
  /** the assistant could not answer: offer ways to reach a person */
  handover?: boolean;
  /** the assistant passed the visitor's request to the business */
  lead?: "saved" | "failed" | "test";
}

interface Props {
  /** one person's own site: "Ask me" instead of "Ask us" */
  personal?: boolean;
  slug: string;
  lang: Lang;
  greeting: string;
  whatsappHref?: string;
  /** #anchor of the enquiry form, when the site has one */
  formHref?: string;
  /** owner testing an unpublished draft inside the builder */
  draft?: boolean;
  /** one-tap starter questions, chosen from the sections the site has */
  topics?: string[];
}

export default function ChatWidget({ slug, lang, greeting, whatsappHref, formHref, draft, topics, personal }: Props) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [msgs, busy]);

  function close() {
    setOpen(false);
    launcherRef.current?.focus();
  }

  async function send(e: React.FormEvent | null, preset?: string) {
    e?.preventDefault();
    const q = (preset ?? text).trim();
    if (!q || busy) return;
    const history = msgs.slice(-8).map(({ role, text }) => ({ role, text }));
    setMsgs((m) => [...m, { role: "user", text: q }]);
    setText("");
    setBusy(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      let signal: AbortSignal;
      if (typeof AbortSignal.timeout === "function") {
        signal = AbortSignal.timeout(35000);
      } else {
        const ctrl = new AbortController();
        timer = setTimeout(() => ctrl.abort(), 35000);
        signal = ctrl.signal;
      }
      const res = await fetch(`/api/sites/${slug}/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: q, history, lang, draft: draft || undefined }),
        signal,
      });
      const data = await res.json().catch(() => null);
      if (!data?.reply) throw new Error();
      setMsgs((m) => [...m, { role: "assistant", text: data.reply, handover: data.answered === false || data.lead === "failed", lead: data.lead }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", text: st("chatError", lang), handover: true }]);
    } finally {
      if (timer) clearTimeout(timer);
    }
    setBusy(false);
    inputRef.current?.focus();
  }

  return (
    <div className="s-chat" onKeyDown={(e) => e.key === "Escape" && open && close()}>
      {open && (
        <div className="s-chat-panel" role="dialog" aria-label={st(personal ? "chatTitleMe" : "chatTitle", lang)}>
          <div className="s-chat-head">
            <strong>{st(personal ? "chatTitleMe" : "chatTitle", lang)}</strong>
            <button type="button" onClick={close} aria-label={st("chatClose", lang)}>✕</button>
          </div>
          <div className="s-chat-log" ref={logRef} role="log" aria-live="polite" aria-busy={busy}>
            {draft && <p className="s-chat-note">{st("chatDraft", lang)}</p>}
            <p className="s-chat-msg bot">{greeting}</p>
            {msgs.length === 0 && !!topics?.length && (
              <div className="s-chat-topics">
                {topics.map((q) => (
                  <button key={q} type="button" onClick={() => send(null, q)}>{q}</button>
                ))}
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={`s-chat-msg ${m.role === "user" ? "me" : "bot"}`}>
                {m.role === "user"
                  ? m.text
                  : linkify(m.text).map((p, j) =>
                      p.href ? (
                        <a key={j} href={p.href} target="_blank" rel="noopener noreferrer nofollow">{p.text}</a>
                      ) : (
                        <span key={j}>{p.text}</span>
                      )
                    )}
                {m.lead && m.lead !== "failed" && (
                  <span className="s-chat-lead">✓ {st(m.lead === "test" ? "chatLeadTest" : "chatLead", lang)}</span>
                )}
                {m.handover && (whatsappHref || formHref) && (
                  <span className="s-chat-actions">
                    {whatsappHref && (
                      <a href={whatsappHref} target="_blank" rel="noopener noreferrer">{st("whatsapp", lang)} ↗</a>
                    )}
                    {formHref && (
                      <a href={formHref} onClick={close}>{st("chatForm", lang)}</a>
                    )}
                  </span>
                )}
              </div>
            ))}
            {busy && <p className="s-chat-msg bot typing">{st("chatThinking", lang)}</p>}
          </div>
          <form className="s-chat-form" onSubmit={send}>
            <input
              ref={inputRef}
              value={text}
              maxLength={500}
              onChange={(e) => setText(e.target.value)}
              placeholder={st("chatPlaceholder", lang)}
              aria-label={st("chatPlaceholder", lang)}
            />
            <button type="submit" className="s-btn" disabled={busy || !text.trim()}>{st("chatSend", lang)}</button>
          </form>
          <p className="s-chat-note">{st("chatNote", lang)}</p>
        </div>
      )}
      <button type="button" ref={launcherRef} className="s-chat-btn" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span aria-hidden="true">✦</span> {st(personal ? "chatOpenMe" : "chatOpen", lang)}
      </button>
    </div>
  );
}
