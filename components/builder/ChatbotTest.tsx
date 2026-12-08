"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Lang } from "@/lib/types";
import { CHAT_MAX_CHARS, historyFor } from "@/lib/chatUi";
import Icon from "@/components/Icon";
import { CB } from "./strings";

type ErrKind = "401" | "429" | "404" | "5xx" | "net";

interface Msg {
  role: "user" | "assistant";
  text: string;
  /** assistant: false means it did not know and handed the visitor off */
  answered?: boolean;
  lead?: "saved" | "failed" | "test";
  /** assistant: the question it was answering (for "Add a note for this question") */
  q?: string;
  /** assistant: a note was already created from this answer */
  noted?: boolean;
  /** user: never got an answer */
  failed?: boolean;
}

interface Props {
  slug: string;
  uiLang: Lang;
  enabled: boolean;
  canAddNote: boolean;
  onAddNote: (question: string) => void;
  onTested: () => void;
}

const errText = (k: ErrKind, l: Lang) =>
  ({ "401": CB.err401, "429": CB.err429, "404": CB.err404, "5xx": CB.err5xx, net: CB.errNet })[k][l];

/** A small chat against the owner's saved draft, using the visitor chat endpoint with draft:true. */
export default function ChatbotTest({ slug, uiLang, enabled, canAddNote, onAddNote, onTested }: Props) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ kind: ErrKind; q: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, busy, err]);

  async function send(q: string, base: Msg[] = msgs) {
    q = q.trim().slice(0, CHAT_MAX_CHARS);
    if (!q || busy || !enabled) return;
    // Same request as the site's chat panel when it tests a draft.
    const history = historyFor(base);
    const mine: Msg = { role: "user", text: q };
    setMsgs([...base, mine]);
    setErr(null);
    setBusy(true);
    let kind: ErrKind | null = null;
    try {
      const res = await fetch(`/api/sites/${slug}/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: q, history, lang: uiLang, draft: true }),
        signal: AbortSignal.timeout?.(35000),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) kind = "401";
      else if (res.status === 429) kind = "429";
      else if (res.status === 404) kind = "404";
      else if (!res.ok || typeof data?.reply !== "string" || !data.reply) kind = "5xx";
      else {
        const lead = data.lead === "saved" || data.lead === "failed" || data.lead === "test" ? data.lead : undefined;
        setMsgs((m) => [...m, { role: "assistant", text: data.reply, answered: data.answered !== false, lead, q }]);
        onTested();
      }
    } catch {
      kind = "net";
    }
    if (kind) {
      const k = kind;
      setMsgs((m) => m.map((x) => (x === mine ? { ...x, failed: true } : x)));
      setErr({ kind: k, q });
    }
    setBusy(false);
    inputRef.current?.focus();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    const q = text;
    setText("");
    send(q);
  }

  function retry() {
    if (!err || busy) return;
    send(err.q, msgs.filter((m) => !m.failed));
  }

  function clear() {
    setMsgs([]);
    setErr(null);
    inputRef.current?.focus();
  }

  if (!enabled) return <p className="hint cb-off-note">{CB.testOffFirst[uiLang]}</p>;

  return (
    <div className="cb-test">
      <p className="hint">{CB.testHint[uiLang]}</p>
      {(msgs.length > 0 || busy || err) && (
        <div className="cb-log" ref={logRef} role="log" aria-label={CB.log[uiLang]} aria-busy={busy} tabIndex={0}>
          {msgs.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className={`cb-msg me${m.failed ? " failed" : ""}`}>
                <span className="sr-only">{CB.you[uiLang]}: </span>
                {m.text}
              </div>
            ) : (
              <div key={i} className="cb-turn">
                <div className="cb-msg bot">
                  <span className="sr-only">{CB.bot[uiLang]}: </span>
                  {m.text}
                </div>
                <div className="cb-meta">
                  <span className={`cb-badge ${m.answered ? "ok" : "warn"}`}>
                    <Icon name={m.answered ? "check" : "contact"} size={12} />
                    {m.answered ? CB.answered[uiLang] : CB.handedOff[uiLang]}
                  </span>
                  {m.lead && <span className="cb-badge">{CB.leadTest[uiLang]}</span>}
                </div>
                {!m.answered && m.q && (
                  m.noted ? (
                    <p className="cb-noted" role="status"><Icon name="check" size={12} /> {CB.noteAdded[uiLang]}</p>
                  ) : (
                    <button
                      type="button"
                      className="btn small cb-addq"
                      disabled={!canAddNote}
                      onClick={() => {
                        setMsgs((all) => all.map((x) => (x === m ? { ...x, noted: true } : x)));
                        onAddNote(m.q!);
                      }}
                    >
                      + {CB.addForQ[uiLang]}
                    </button>
                  )
                )}
              </div>
            ),
          )}
          {busy && <p className="cb-busy">{CB.sending[uiLang]}</p>}
        </div>
      )}
      {err && (
        <div className="cb-err" role="alert">
          <span>{errText(err.kind, uiLang)}</span>
          <button type="button" className="btn small" onClick={retry} disabled={busy}>↻ {CB.retry[uiLang]}</button>
        </div>
      )}
      <form className="cb-ask" onSubmit={submit}>
        <label htmlFor="cb-q" className="sr-only">{CB.testLabel[uiLang]}</label>
        <input
          id="cb-q"
          ref={inputRef}
          value={text}
          maxLength={CHAT_MAX_CHARS}
          placeholder={CB.testPlaceholder[uiLang]}
          autoComplete="off"
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn small primary" disabled={busy || !text.trim()}>
          {busy ? CB.sending[uiLang] : CB.send[uiLang]}
        </button>
        {msgs.length > 0 && !busy && (
          <button type="button" className="btn small quiet" onClick={clear}>{CB.clear[uiLang]}</button>
        )}
      </form>
    </div>
  );
}
