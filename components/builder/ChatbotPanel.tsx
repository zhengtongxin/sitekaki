"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChatConfig, Lang, newId, SiteDoc } from "@/lib/types";
import { ui, uiMixed } from "@/lib/ui";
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
  const [openNotes, setOpenNotes] = useState<Set<string>>(() => new Set());
  const toggleNote = (id: string) =>
    setOpenNotes((o) => {
      const n = new Set(o);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  // A new note opens with its title field focused; after a removal focus goes to a neighbour (or "Add").
  const newNote = useRef<string | null>(null);
  const refocus = useRef<string | null>(null);
  useEffect(() => {
    const id = newNote.current ? `nt-${newNote.current}` : refocus.current;
    newNote.current = refocus.current = null;
    if (id) document.getElementById(id)?.focus();
  }, [chat.notes]);
  return (
    <div className="bld-tabpanel" role="tabpanel" id="bld-panel-ai" aria-labelledby="bld-tab-ai">
      <h2>{ui("aiPanelTitle", uiLang)}</h2>
      <div className="fields">
        <section className="chat-box" id="chat-settings">
          <label className="field check">
            <input type="checkbox" checked={chat.enabled} onChange={(e) => setChat({ enabled: e.target.checked })} />
            {ui("assistantOn", uiLang)}
          </label>
          <p className="hint">{uiMixed("assistantHint", uiLang)}</p>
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
                {chat.notes.map((n, i) => {
                  const name = n.title || `${ui("note", uiLang)} ${i + 1}`;
                  const isOpen = openNotes.has(n.id);
                  return (
                    // Same pattern as the inspector's list items: the remove button sits beside the
                    // disclosure button, not inside it (a <summary> must not contain other controls).
                    <div className="item ins-item" data-open={isOpen || undefined} key={n.id}>
                      <div className="ins-item-head">
                        <button type="button" id={`nh-${n.id}`} className="ins-toggle" aria-expanded={isOpen} aria-controls={`note-${n.id}`} onClick={() => toggleNote(n.id)}>
                          <Icon name="back" size={14} />
                          <span className="item-name">{name}</span>
                        </button>
                        <span className="item-tools">
                          <button
                            type="button"
                            title={ui("remove", uiLang)}
                            aria-label={`${ui("remove", uiLang)}: ${name}`}
                            onClick={() => {
                              const next = chat.notes[i + 1] ?? chat.notes[i - 1];
                              refocus.current = next ? `nh-${next.id}` : "note-add";
                              setChat({ notes: chat.notes.filter((x) => x.id !== n.id) });
                            }}
                          ><Icon name="close" size={14} /></button>
                        </span>
                      </div>
                      <div className="note-edit" id={`note-${n.id}`} hidden={!isOpen}>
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
                    </div>
                  );
                })}
                <button
                  type="button"
                  id="note-add"
                  className="btn small"
                  disabled={chat.notes.length >= 40}
                  onClick={() => {
                    const id = newId();
                    setChat({ notes: [...chat.notes, { id, title: "", body: "" }] });
                    setOpenNotes((o) => new Set(o).add(id));
                    newNote.current = id;
                  }}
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
