"use client";

import Link from "next/link";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { ChatConfig, defaultChat, Lang, newId, SiteDoc } from "@/lib/types";
import { ui } from "@/lib/ui";
import Icon from "@/components/Icon";
import ChatbotNotes, { MAX_NOTES, NOTE_TITLE_MAX } from "./ChatbotNotes";
import ChatbotTest from "./ChatbotTest";
import { pageKnowledge } from "./chatbotKnowledge";
import { CB, CB2 } from "./strings";
import "@/app/inspector.css";
import "@/app/chatbot-panel.css";

interface Props {
  slug: string;
  uiLang: Lang;
  doc: SiteDoc;
  chat: ChatConfig;
  setChat: (patch: Partial<ChatConfig>) => void;
  /** opens the chat bubble in the preview (on phones after switching to the Page tab) */
  onTry: () => void;
}

const GREETING_MAX = 200;
const LANG_LABEL: Record<Lang, string> = { en: "EN", zh: "中文" };
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

type Tone = "good" | "muted";

function Step({ n, title, status, tone, uiLang, children }: { n: number; title: string; status: string; tone: Tone; uiLang: Lang; children: ReactNode }) {
  return (
    <section className="cb-step" aria-labelledby={`cb-s${n}`}>
      <h3 id={`cb-s${n}`} className="cb-step-head">
        <span className="cb-num" aria-hidden="true">{n}</span>
        <span className="sr-only">{CB.step[uiLang]} {n} {CB.stepOf[uiLang]}: </span>
        <span className="cb-step-title">{title}</span>
        <span className={`cb-status ${tone}`}>
          {tone === "good" && <Icon name="check" size={12} />}
          <span className="sr-only">, </span>
          {status}
        </span>
      </h3>
      <div className="cb-step-body">{children}</div>
    </section>
  );
}

/** The AI chatbot tab: a three-step setup (turn it on, what it knows, try it). Stored data is unchanged. */
export default function ChatbotPanel({ slug, uiLang, doc, chat, setChat, onTry }: Props) {
  const [openNotes, setOpenNotes] = useState<Set<string>>(() => new Set());
  const [tested, setTested] = useState(false);
  const toggleNote = (id: string) =>
    setOpenNotes((o) => {
      const n = new Set(o);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  // After a note is added or removed, focus moves to the element named here (title, body, neighbour or "Add").
  const pendingFocus = useRef<string | null>(null);
  useEffect(() => {
    const id = pendingFocus.current;
    pendingFocus.current = null;
    if (id) document.getElementById(id)?.focus();
  }, [chat.notes]);

  const addNote = (title = "") => {
    if (chat.notes.length >= MAX_NOTES) return;
    const id = newId();
    setChat({ notes: [...chat.notes, { id, title: title.slice(0, NOTE_TITLE_MAX), body: "" }] });
    setOpenNotes((o) => new Set(o).add(id));
    pendingFocus.current = title ? `nb-${id}` : `nt-${id}`;
  };

  const known = useMemo(() => pageKnowledge(doc), [doc]);
  const usedNotes = chat.notes.filter((n) => n.body.trim()).length;
  const def = defaultChat().greeting;
  const g = chat.greeting ?? def;
  const setGreeting = (lang: Lang, v: string) => setChat({ greeting: { ...g, [lang]: v.slice(0, GREETING_MAX) } });

  const itemsLine = (label: { en: string; zh: string }, n: number) =>
    fill(CB2.itemsOf[uiLang], { n, x: uiLang === "en" ? label.en.toLowerCase() : label.zh });

  return (
    <div className="bld-tabpanel" role="tabpanel" id="bld-panel-ai" aria-labelledby="bld-tab-ai">
      <h2>{ui("aiPanelTitle", uiLang)}</h2>
      <div className="fields cb-root">
        <section className="chat-box" id="chat-settings">
          <Step n={1} title={CB.s1[uiLang]} status={chat.enabled ? CB.on[uiLang] : CB.off[uiLang]} tone={chat.enabled ? "good" : "muted"} uiLang={uiLang}>
            <label className="cb-switch">
              <input type="checkbox" role="switch" checked={chat.enabled} aria-describedby="cb-on-line" onChange={(e) => setChat({ enabled: e.target.checked })} />
              <span className="cb-track" aria-hidden="true" />
              <span>{CB.switchLabel[uiLang]}</span>
            </label>
            <p className="hint" id="cb-on-line">{chat.enabled ? CB.onLine[uiLang] : CB.offLine[uiLang]}</p>
            {chat.enabled && (
              <fieldset className="cb-greet">
                <legend>{CB.greeting[uiLang]}</legend>
                <p className="hint">{CB.greetingHint[uiLang]}</p>
                <div className="cb-greet-grid">
                  {(["en", "zh"] as Lang[]).map((lang) => {
                    const other: Lang = lang === "en" ? "zh" : "en";
                    const val = g[lang] ?? "";
                    const missing = !val.trim() && !!(g[other] ?? "").trim();
                    const id = `cb-greet-${lang}`;
                    const desc = [missing && `${id}-miss`, val.length >= GREETING_MAX * 0.8 && `${id}-count`].filter(Boolean).join(" ");
                    return (
                      <div key={lang} className={`cb-greet-col${missing ? " is-missing" : ""}`}>
                        <label htmlFor={id} className="cb-greet-label">
                          <span className="tag">{LANG_LABEL[lang]}</span>
                          {missing && <span id={`${id}-miss`} className="ins-missing">{CB2.greetingMissing[uiLang]}</span>}
                        </label>
                        <textarea
                          id={id}
                          rows={3}
                          lang={lang === "zh" ? "zh-Hans" : "en"}
                          maxLength={GREETING_MAX}
                          value={val}
                          placeholder={def[lang]}
                          aria-label={`${CB.greeting[uiLang]} — ${LANG_LABEL[lang]}`}
                          aria-describedby={desc || undefined}
                          onChange={(e) => setGreeting(lang, e.target.value)}
                        />
                        <div className="cb-greet-foot">
                          {!val.trim() && (
                            <button type="button" className="cb-link" onClick={() => { setGreeting(lang, def[lang]); document.getElementById(id)?.focus(); }}>
                              {CB.useSuggested[uiLang]}
                            </button>
                          )}
                          {val.length >= GREETING_MAX * 0.8 && (
                            <span id={`${id}-count`} className={`ins-count${val.length >= GREETING_MAX ? " full" : ""}`}>{val.length} / {GREETING_MAX} {CB.chars[uiLang]}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {!g.en.trim() && !g.zh.trim() && <p className="hint cb-warn">{CB.bothEmpty[uiLang]}</p>}
              </fieldset>
            )}
          </Step>

          <Step
            n={2}
            title={CB.s2[uiLang]}
            status={fill(CB2.knowsStatus[uiLang], { a: known.sections.length, b: usedNotes })}
            tone={known.sections.length + usedNotes > 0 ? "good" : "muted"}
            uiLang={uiLang}
          >
            <div className="cb-known">
              <p className="list-title" id="cb-known-title">{CB.fromPage[uiLang]}</p>
              {known.sections.length === 0 && !known.basics.name ? (
                <p className="hint">{CB.nothingYet[uiLang]}</p>
              ) : (
                <ul aria-labelledby="cb-known-title">
                  {(known.basics.name || known.basics.whatsapp) && (
                    <li>
                      <Icon name="shop" size={14} />
                      <span>{known.basics.whatsapp ? CB.basics[uiLang] : CB.basicsName[uiLang]}</span>
                    </li>
                  )}
                  {known.sections.map((s) => (
                    <li key={s.id}>
                      <Icon name="layers" size={14} />
                      <span>
                        {s.label[uiLang]}
                        {s.list && <span className="cb-n">{itemsLine(s.list.label, s.list.n)}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {known.skipped.length > 0 && (
                <p className="hint cb-skipped">
                  {CB.skipped[uiLang]} {known.skipped.map((l) => l[uiLang]).join(uiLang === "zh" ? "、" : ", ")}
                </p>
              )}
            </div>
            <ChatbotNotes
              uiLang={uiLang}
              notes={chat.notes}
              setNotes={(notes) => setChat({ notes })}
              open={openNotes}
              toggle={toggleNote}
              addNote={addNote}
              focusAfter={(id) => (pendingFocus.current = id)}
            />
          </Step>

          <Step
            n={3}
            title={CB.s3[uiLang]}
            status={!chat.enabled ? CB.off[uiLang] : tested ? CB.tested[uiLang] : CB.notTested[uiLang]}
            tone={chat.enabled && tested ? "good" : "muted"}
            uiLang={uiLang}
          >
            <ChatbotTest
              slug={slug}
              uiLang={uiLang}
              enabled={chat.enabled}
              canAddNote={chat.notes.length < MAX_NOTES}
              onAddNote={(q) => addNote(q)}
              onTested={() => setTested(true)}
            />
            {chat.enabled && (
              <button type="button" className="cb-link cb-preview" onClick={onTry}>
                <Icon name="chat" size={14} /> {CB.openPreview[uiLang]}
              </button>
            )}
          </Step>

          <Link href={`/builder/${slug}/chats`} className="btn small cb-chats">{ui("chats", uiLang)}</Link>
        </section>
      </div>
    </div>
  );
}
