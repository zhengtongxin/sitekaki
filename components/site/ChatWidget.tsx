"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Lang } from "@/lib/types";
import { st } from "@/lib/siteText";
import { linkify } from "@/lib/linkify";
import {
  CHAT_COUNTER_FROM,
  CHAT_MAX_CHARS,
  ChatMsg,
  capMsgs,
  chatStorageKey,
  historyFor,
  isSendKey,
  parseMsgs,
  pickStarters,
  serializeMsgs,
} from "@/lib/chatUi";
import "@/app/chat.css";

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

function readStored(key: string): ChatMsg[] {
  try {
    return parseMsgs(window.sessionStorage.getItem(key));
  } catch {
    return [];
  }
}

export default function ChatWidget({ slug, lang, greeting, whatsappHref, formHref, draft, topics, personal }: Props) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [announce, setAnnounce] = useState("");
  const key = chatStorageKey(slug, lang, draft);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const countId = useId();

  // Restore this tab's conversation (per site and language) the first time the panel opens.
  if (open && loadedKey !== key) {
    setLoadedKey(key);
    setMsgs(readStored(key));
  }

  useEffect(() => {
    if (loadedKey !== key) return;
    try {
      if (msgs.length) window.sessionStorage.setItem(key, serializeMsgs(msgs));
      else window.sessionStorage.removeItem(key);
    } catch {
      /* storage full or blocked: the chat still works for this page view */
    }
  }, [msgs, key, loadedKey]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [msgs, busy, open]);

  // Grow the textarea with its content, from one line up to four (CSS caps the height).
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + (el.offsetHeight - el.clientHeight)}px`;
  }, [text, open]);

  function close() {
    setOpen(false);
    launcherRef.current?.focus();
  }

  function clear() {
    setMsgs([]);
    setAnnounce("");
    inputRef.current?.focus();
  }

  async function send(preset?: string) {
    const q = (preset ?? text).trim().slice(0, CHAT_MAX_CHARS);
    if (!q || busy) return;
    const history = historyFor(msgs);
    const mine: ChatMsg = { role: "user", text: q };
    setMsgs((m) => capMsgs([...m, mine]));
    if (preset === undefined) setText("");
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
      if (typeof data?.reply !== "string" || !data.reply) throw new Error();
      setMsgs((m) => capMsgs([...m, { role: "assistant", text: data.reply, handover: data.answered === false || data.lead === "failed", lead: data.lead }]));
      setAnnounce(data.reply);
    } catch {
      setMsgs((m) => m.map((x) => (x === mine ? { ...x, failed: true } : x)));
      setAnnounce(st("chatFailed", lang));
    } finally {
      if (timer) clearTimeout(timer);
    }
    setBusy(false);
    inputRef.current?.focus();
  }

  function retry(i: number) {
    const m = msgs[i];
    if (!m || busy) return;
    setMsgs((all) => all.filter((x) => x !== m));
    send(m.text);
  }

  const starters = pickStarters(topics, 3);
  const left = CHAT_MAX_CHARS - text.length;
  const title = st(personal ? "chatTitleMe" : "chatTitle", lang);

  const handover = (whatsappHref || formHref) && (
    <span className="s-chat-actions">
      {whatsappHref && (
        <a href={whatsappHref} target="_blank" rel="noopener noreferrer">{st("whatsapp", lang)} ↗</a>
      )}
      {formHref && <a href={formHref} onClick={close}>{st("chatForm", lang)}</a>}
    </span>
  );

  return (
    <div className="s-chat" onKeyDown={(e) => e.key === "Escape" && open && close()}>
      {open && (
        <div className="s-chat-panel" role="dialog" aria-label={title}>
          <div className="s-chat-head">
            <strong>{title}</strong>
            <span className="s-chat-head-tools">
              {msgs.length > 0 && !busy && (
                <button type="button" className="s-chat-clear" onClick={clear}>{st("chatClear", lang)}</button>
              )}
              <button type="button" className="s-chat-x" onClick={close} aria-label={st("chatClose", lang)}>
                <span aria-hidden="true">✕</span>
              </button>
            </span>
          </div>
          <div className="s-chat-log" ref={logRef} role="log" aria-live="off" aria-busy={busy}>
            {draft && <p className="s-chat-note">{st("chatDraft", lang)}</p>}
            <p className="s-chat-msg bot">{greeting}</p>
            {msgs.length === 0 && !busy && starters.length > 0 && (
              <div className="s-chat-topics" role="group" aria-label={st("chatSuggest", lang)}>
                {starters.map((q) => (
                  <button key={q} type="button" onClick={() => send(q)}>{q}</button>
                ))}
              </div>
            )}
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className={`s-chat-row me${m.failed ? " failed" : ""}`}>
                  <div className="s-chat-msg me">{m.text}</div>
                  {m.failed && (
                    <div className="s-chat-fail">
                      <span>{st("chatFailed", lang)}</span>
                      <button type="button" onClick={() => retry(i)} disabled={busy}>↻ {st("chatRetry", lang)}</button>
                      {handover}
                    </div>
                  )}
                </div>
              ) : (
                <div key={i} className="s-chat-msg bot">
                  {linkify(m.text).map((p, j) =>
                    p.href ? (
                      <a key={j} href={p.href} target="_blank" rel="noopener noreferrer nofollow">{p.text}</a>
                    ) : (
                      <span key={j}>{p.text}</span>
                    )
                  )}
                  {m.lead && m.lead !== "failed" && (
                    <span className="s-chat-lead">✓ {st(m.lead === "test" ? "chatLeadTest" : "chatLead", lang)}</span>
                  )}
                  {m.handover && handover}
                </div>
              )
            )}
            {busy && (
              <div className="s-chat-msg bot s-chat-typing">
                <span className="s-chat-dots" aria-hidden="true"><i /><i /><i /></span>
                <span className="s-chat-sr">{st("chatThinking", lang)}</span>
              </div>
            )}
          </div>
          <p className="s-chat-sr" aria-live="polite" aria-atomic="true">{announce}</p>
          <form
            className="s-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <div className="s-chat-field">
              <textarea
                ref={inputRef}
                rows={1}
                value={text}
                maxLength={CHAT_MAX_CHARS}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (isSendKey({ key: e.key, shiftKey: e.shiftKey, isComposing: e.nativeEvent.isComposing, keyCode: e.keyCode })) {
                    e.preventDefault();
                    send();
                  }
                }}
                enterKeyHint="send"
                placeholder={st("chatPlaceholder", lang)}
                aria-label={st("chatPlaceholder", lang)}
                aria-describedby={text.length >= CHAT_COUNTER_FROM ? countId : undefined}
              />
              {text.length >= CHAT_COUNTER_FROM && (
                <span id={countId} className={`s-chat-count${left <= 20 ? " low" : ""}`}>
                  {left}<span className="s-chat-sr"> {st("chatLimit", lang)}</span>
                </span>
              )}
            </div>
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
