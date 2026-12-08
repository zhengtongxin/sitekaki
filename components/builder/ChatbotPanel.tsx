"use client";

import Link from "next/link";
import { ChatConfig, Lang, newId, SiteDoc } from "@/lib/types";
import { ui } from "@/lib/ui";
import Icon from "@/components/Icon";
import FieldsEditor from "./Inspector";

interface Props {
  slug: string;
  uiLang: Lang;
  doc: SiteDoc;
  chat: ChatConfig;
  setChat: (patch: Partial<ChatConfig>) => void;
  /** "Try it": opens the chat bubble in the preview (on phones after switching to the Page tab). */
  onTry: () => void;
}

/** The AI chatbot tab: turn the assistant on, its greeting and the notes it answers from. */
export default function ChatbotPanel({ slug, uiLang, doc, chat, setChat, onTry }: Props) {
  return (
    <div className="bld-tabpanel" role="tabpanel" id="bld-panel-ai" aria-labelledby="bld-tab-ai">
      <h2>{ui("aiPanelTitle", uiLang)}</h2>
      <div className="fields">
        <section className="chat-box" id="chat-settings">
          <label className="field check">
            <input type="checkbox" checked={chat.enabled} onChange={(e) => setChat({ enabled: e.target.checked })} />
            {ui("assistantOn", uiLang)}
          </label>
          <p className="hint">{ui("assistantHint", uiLang)}</p>
          {chat.enabled && (
            <>
              <FieldsEditor
                idPrefix="chat"
                uiLang={uiLang}
                fields={[{ key: "greeting", kind: "text", label: { en: ui("greeting", "en"), zh: ui("greeting", "zh") } }]}
                data={chat}
                onChange={(_, v) => setChat({ greeting: { en: String(v.en).slice(0, 200), zh: String(v.zh).slice(0, 200) } })}
              />
              <div className="field list">
                <p className="list-title">{ui("notes", uiLang)}</p>
                <p className="hint">{ui("notesHint", uiLang)}</p>
                {chat.notes.map((n, i) => (
                  <details className="item" key={n.id}>
                    <summary>
                      <span className="item-name">{n.title || `${ui("note", uiLang)} ${i + 1}`}</span>
                      <span className="item-tools">
                        <button
                          type="button"
                          title={ui("remove", uiLang)}
                          aria-label={ui("remove", uiLang)}
                          onClick={(e) => {
                            e.preventDefault();
                            setChat({ notes: chat.notes.filter((x) => x.id !== n.id) });
                          }}
                        ><Icon name="close" size={14} /></button>
                      </span>
                    </summary>
                    <div className="note-edit">
                      <label htmlFor={`nt-${n.id}`} className="sr-only">{ui("noteTitle", uiLang)}</label>
                      <input
                        id={`nt-${n.id}`}
                        placeholder={ui("noteTitle", uiLang)}
                        maxLength={120}
                        value={n.title}
                        onChange={(e) => setChat({ notes: chat.notes.map((x) => (x.id === n.id ? { ...x, title: e.target.value } : x)) })}
                      />
                      <label htmlFor={`nb-${n.id}`} className="sr-only">{ui("noteBody", uiLang)}</label>
                      <textarea
                        id={`nb-${n.id}`}
                        placeholder={ui("noteBody", uiLang)}
                        maxLength={4000}
                        value={n.body}
                        onChange={(e) => setChat({ notes: chat.notes.map((x) => (x.id === n.id ? { ...x, body: e.target.value } : x)) })}
                      />
                    </div>
                  </details>
                ))}
                <button
                  type="button"
                  className="btn small"
                  disabled={chat.notes.length >= 40}
                  onClick={() => setChat({ notes: [...chat.notes, { id: newId(), title: "", body: "" }] })}
                >
                  + {ui("add", uiLang)} {ui("note", uiLang)}
                </button>
              </div>
              <div className="ai-facts">
                <p className="list-title">{ui("aiKnows", uiLang)}</p>
                <p><Icon name="layers" size={15} /> {doc.blocks.filter((b) => b.type !== "reviews" && b.type !== "gallery").length} {ui("aiKnowsLine", uiLang)}</p>
                <p><Icon name="about" size={15} /> {chat.notes.filter((n) => n.body.trim()).length} {ui("aiNotesLine", uiLang)}</p>
              </div>
              <div className="ai-facts">
                <p className="list-title">{ui("aiTry", uiLang)}</p>
                <p className="hint">{ui("tryIt", uiLang)}</p>
                <button type="button" className="btn small" onClick={onTry}>
                  <Icon name="chat" size={14} /> {ui("aiTryBtn", uiLang)}
                </button>
              </div>
              <Link href={`/builder/${slug}/chats`} className="btn small">{ui("chats", uiLang)}</Link>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
