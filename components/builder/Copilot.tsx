"use client";

import { useEffect, useRef, useState } from "react";
import type { Op } from "@/lib/copilot";
import { Lang, SiteDoc } from "@/lib/types";
import { ui, UiKey } from "@/lib/ui";
import Icon from "@/components/Icon";

interface Msg {
  role: "user" | "assistant";
  text: string;
  /** how many changes this reply made to the site */
  changes?: number;
  failed?: boolean;
}

interface Props {
  slug: string;
  uiLang: Lang;
  /** the newest copy of the site, including edits not yet saved */
  getDoc: () => SiteDoc;
  /** true when the site is still nearly empty, so the AI opens by asking about the business */
  fresh: boolean;
  onApply: (ops: Op[]) => void;
  /** undoes the AI's most recent set of changes; null when there is nothing to undo */
  onUndo: (() => void) | null;
  /** an instruction from elsewhere in the editor (the publish check); a new `n` sends it */
  ask?: { n: number; text: string } | null;
  /** one person's own site rather than a business */
  personal?: boolean;
}

const QUICK: UiKey[] = ["cpReview", "cpGaps", "cpTranslate", "cpPromo"];

/** The owner's conversation with the AI builder, which edits the site itself. */
export default function Copilot({ slug, uiLang, getDoc, fresh, onApply, onUndo, ask, personal }: Props) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const started = useRef(false);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [msgs, busy]);

  /** `source` is pasted material (a listing, an old website) for the AI to build the site from. */
  async function send(message: string, source?: string) {
    const q = message.trim();
    if (!q || busy) return;
    setImporting(false);
    const history = msgs.filter((m) => !m.failed).slice(-10).map(({ role, text }) => ({ role, text }));
    setMsgs((m) => [...m, { role: "user", text: q }]);
    setText("");
    setBusy(true);
    try {
      const res = await fetch(`/api/sites/${slug}/copilot`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: q, history, doc: getDoc(), source }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data: { reply: string; ops: Op[] } = await res.json();
      if (data.ops.length) onApply(data.ops);
      setMsgs((m) => [...m, { role: "assistant", text: data.reply, changes: data.ops.length }]);
    } catch (e) {
      const busyErr = e instanceof Error && e.message === "429";
      setMsgs((m) => [...m, { role: "assistant", text: ui(busyErr ? "cpBusy" : "cpFailed", uiLang), failed: true }]);
    }
    setBusy(false);
  }

  // Material pasted on the create form: build from it as soon as the editor opens.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let source: string | null = null;
    try {
      source = sessionStorage.getItem(`sk-import:${slug}`);
      sessionStorage.removeItem(`sk-import:${slug}`);
    } catch {}
    if (source) send(ui("cpImportMsg", uiLang), source);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const asked = useRef(0);
  useEffect(() => {
    if (!ask || ask.n === asked.current) return;
    asked.current = ask.n;
    send(ask.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask]);

  const last = msgs[msgs.length - 1];
  return (
    <div className="cp">
      <div className="cp-log" ref={logRef} role="log" aria-live="polite">
        <p className="cp-msg bot">{ui(fresh ? (personal ? "cpHelloMe" : "cpHelloNew") : "cpHello", uiLang)}</p>
        {msgs.map((m, i) => (
          <div key={i} className={`cp-msg ${m.role === "user" ? "me" : "bot"}${m.failed ? " failed" : ""}`}>
            {m.text}
            {!!m.changes && (
              <span className="cp-done">
                <Icon name="check" size={13} /> {m.changes} {ui(m.changes === 1 ? "cpChange" : "cpChanges", uiLang)}
              </span>
            )}
          </div>
        ))}
        {busy && <p className="cp-msg bot typing">{ui("cpThinking", uiLang)}</p>}
      </div>
      {onUndo && !busy && last?.changes ? (
        <button type="button" className="btn quiet small cp-undo" onClick={onUndo}>
          <Icon name="undo" size={14} /> {ui("cpUndo", uiLang)}
        </button>
      ) : null}
      {!busy && !importing && (
        <div className="chips cp-quick">
          <button type="button" className="cp-import" onClick={() => { setText(""); setImporting(true); }}>
            <Icon name="spark" size={13} /> {ui("cpImport", uiLang)}
          </button>
          {QUICK.map((k) => (
            <button key={k} type="button" onClick={() => send(ui(k, uiLang))}>{ui(k, uiLang)}</button>
          ))}
        </div>
      )}
      <form
        className="cp-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (importing) send(ui("cpImportMsg", uiLang), text);
          else send(text);
        }}
      >
        <label htmlFor="cp-in" className="sr-only">{ui("cpPlaceholder", uiLang)}</label>
        <textarea
          id="cp-in"
          rows={importing ? 9 : 3}
          value={text}
          maxLength={importing ? 8000 : 4000}
          placeholder={ui(importing ? (personal ? "cpImportPhMe" : "cpImportPh") : "cpPlaceholder", uiLang)}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (!importing && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send(text);
            }
          }}
        />
        {importing && (
          <button type="button" className="btn quiet" onClick={() => { setImporting(false); setText(""); }}>{ui("cpCancel", uiLang)}</button>
        )}
        <button className="btn primary" disabled={busy || !text.trim()}>{ui(importing ? "cpImportGo" : "cpSend", uiLang)}</button>
      </form>
      <p className="cp-note">{ui("cpNote", uiLang)}</p>
    </div>
  );
}
