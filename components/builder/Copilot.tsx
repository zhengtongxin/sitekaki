"use client";

import { useEffect, useRef, useState } from "react";
import type { Op } from "@/lib/copilot";
import { Lang, pick, SiteDoc } from "@/lib/types";
import { ui, uiMixed, UiKey } from "@/lib/ui";
import Icon from "@/components/Icon";
import "@/app/copilot.css";

interface Msg {
  role: "user" | "assistant";
  text: string;
  /** how many changes this reply made to the site */
  changes?: number;
  failed?: boolean;
  /** why a failed reply failed, so the message can say what to do */
  why?: "auth" | "busy" | "server" | "network";
}

const T = {
  you: { en: "You", zh: "您" },
  ai: { en: "AI builder", zh: "AI 建站助手" },
  retry: { en: "Try again", zh: "重试" },
  auth: { en: "You are signed out. Sign in again, then try again.", zh: "登录已过期。请重新登录后重试。" },
  server: { en: "The AI had a problem on its side. Try again in a moment.", zh: "AI 服务暂时出了问题，请稍后重试。" },
  network: { en: "No connection. Check your internet, then try again.", zh: "网络未连接。请检查网络后重试。" },
  paste: { en: "Paste your material", zh: "粘贴您的资料" },
  send: { en: "Press Enter to send, Shift+Enter for a new line", zh: "按 Enter 发送，Shift+Enter 换行" },
  suggest: { en: "Suggestions", zh: "快捷提问" },
} as const;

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
  const [canRetry, setCanRetry] = useState(false);
  const started = useRef(false);
  const logRef = useRef<HTMLDivElement>(null);
  const inRef = useRef<HTMLTextAreaElement>(null);
  const lastReq = useRef<{ q: string; source?: string } | null>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [msgs, busy]);

  // The box grows with what is typed, from 2 to 6 lines.
  useEffect(() => {
    const el = inRef.current;
    if (!el) return;
    if (importing) {
      el.style.height = "";
      return;
    }
    el.style.height = "auto";
    const cs = getComputedStyle(el);
    const line = parseFloat(cs.lineHeight) || 20;
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const h = Math.min(Math.max(el.scrollHeight, line * 2 + pad), line * 6 + pad);
    el.style.height = `${h}px`;
    el.style.overflowY = el.scrollHeight > h ? "auto" : "hidden";
  }, [text, importing]);

  /** `source` is pasted material (a listing, an old website) for the AI to build the site from. */
  async function send(message: string, source?: string) {
    const q = message.trim();
    if (!q || busy) return;
    setImporting(false);
    lastReq.current = { q, source };
    setCanRetry(true);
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
      const code = e instanceof Error ? Number(e.message) : NaN;
      const why: Msg["why"] = code === 429 ? "busy" : code === 401 || code === 403 ? "auth" : code >= 500 ? "server" : Number.isNaN(code) ? "network" : undefined;
      const text = why === "busy" ? ui("cpBusy", uiLang) : why ? pick(T[why], uiLang) : ui("cpFailed", uiLang);
      setMsgs((m) => [...m, { role: "assistant", text, failed: true, why }]);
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

  /** Drops the failed reply and the message before it, then sends that message again. */
  function retry() {
    const req = lastReq.current;
    if (!req || busy) return;
    setMsgs((m) => (m[m.length - 1]?.failed ? m.slice(0, -2) : m));
    send(req.q, req.source);
  }

  const started2 = msgs.length > 0;
  return (
    <div className="cp">
      <div className="cp-log" ref={logRef} role="log" aria-live="polite">
        <div className="cp-row bot">
          <span className="cp-av" aria-hidden><Icon name="spark" size={13} /></span>
          <div className="cp-col">
            <span className="cp-who">{pick(T.ai, uiLang)}</span>
            <p className="cp-msg bot">{uiMixed(fresh ? (personal ? "cpHelloMe" : "cpHelloNew") : "cpHello", uiLang)}</p>
          </div>
        </div>
        {msgs.map((m, i) => {
          const me = m.role === "user";
          const newest = i === msgs.length - 1;
          return (
            <div key={i} className={`cp-row ${me ? "me" : "bot"}`}>
              {!me && <span className="cp-av" aria-hidden><Icon name="spark" size={13} /></span>}
              <div className="cp-col">
                <span className="cp-who">{pick(me ? T.you : T.ai, uiLang)}</span>
                <div className={`cp-msg ${me ? "me" : "bot"}${m.failed ? " failed" : ""}`} role={m.failed ? "alert" : undefined}>
                  {m.text}
                  {!!m.changes && (
                    <span className="cp-done">
                      <Icon name="check" size={13} /> {m.changes} {ui(m.changes === 1 ? "cpChange" : "cpChanges", uiLang)}
                    </span>
                  )}
                </div>
                {m.failed && newest && m.why !== "auth" && canRetry && (
                  <button type="button" className="btn small cp-retry" disabled={busy} onClick={retry}>{pick(T.retry, uiLang)}</button>
                )}
                {newest && !!m.changes && onUndo && !busy && (
                  <button type="button" className="btn quiet small cp-undo" onClick={onUndo}>
                    <Icon name="undo" size={14} /> {ui("cpUndo", uiLang)}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {busy && (
          <div className="cp-row bot">
            <span className="cp-av" aria-hidden><Icon name="spark" size={13} /></span>
            <div className="cp-col">
              <span className="cp-who">{pick(T.ai, uiLang)}</span>
              <p className="cp-msg bot typing">
                <span className="cp-dots" aria-hidden><i /><i /><i /></span>
                <span>{ui("cpThinking", uiLang)}</span>
              </p>
            </div>
          </div>
        )}
      </div>
      {!busy && !importing && (
        <div className={`chips cp-quick${started2 ? " strip" : ""}`} role="group" aria-label={pick(T.suggest, uiLang)}>
          <button type="button" className="cp-import" onClick={() => { setText(""); setImporting(true); }}>
            <Icon name="spark" size={13} /> {ui("cpImport", uiLang)}
          </button>
          {QUICK.map((k) => (
            <button key={k} type="button" onClick={() => send(ui(k, uiLang))}>{uiMixed(k, uiLang)}</button>
          ))}
        </div>
      )}
      <form
        className={`cp-form${importing ? " importing" : ""}`}
        onSubmit={(e) => {
          e.preventDefault();
          if (importing) send(ui("cpImportMsg", uiLang), text);
          else send(text);
        }}
      >
        {importing && (
          <div className="cp-paste-head">
            <strong>{pick(T.paste, uiLang)}</strong>
            <button type="button" className="btn small cp-cancel" onClick={() => { setImporting(false); setText(""); }}>
              <Icon name="close" size={13} /> {ui("cpCancel", uiLang)}
            </button>
          </div>
        )}
        <label htmlFor="cp-in" className="sr-only">{ui("cpPlaceholder", uiLang)}</label>
        <textarea
          id="cp-in"
          ref={inRef}
          rows={importing ? 9 : 2}
          value={text}
          maxLength={importing ? 8000 : 4000}
          placeholder={ui(importing ? (personal ? "cpImportPhMe" : "cpImportPh") : "cpPlaceholder", uiLang)}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            const composing = e.nativeEvent.isComposing || e.keyCode === 229;
            if (!importing && e.key === "Enter" && !e.shiftKey && !composing) {
              e.preventDefault();
              send(text);
            }
          }}
        />
        <div className="cp-send-row">
          {!importing && <span className="cp-hint">{pick(T.send, uiLang)}</span>}
          <button className="btn primary" disabled={busy || !text.trim()}>{ui(importing ? "cpImportGo" : "cpSend", uiLang)}</button>
        </div>
      </form>
      <p className="cp-note">{ui("cpNote", uiLang)}</p>
    </div>
  );
}
