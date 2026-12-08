"use client";

import { ChatNote, Lang } from "@/lib/types";
import { ui } from "@/lib/ui";
import Icon from "@/components/Icon";
import { CB, CB2 } from "./strings";

export const MAX_NOTES = 40;
export const NOTE_TITLE_MAX = 120;
export const NOTE_BODY_MAX = 4000;

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/** Shown from 80% of the limit, like the inspector's counters. */
function Counter({ id, len, max, uiLang }: { id: string; len: number; max: number; uiLang: Lang }) {
  if (len < max * 0.8) return null;
  const full = len >= max;
  return (
    <span id={id} className={`ins-count${full ? " full" : ""}`} role={full ? "status" : undefined}>
      {len} / {max} {CB.chars[uiLang]}
    </span>
  );
}

interface Props {
  uiLang: Lang;
  notes: ChatNote[];
  setNotes: (notes: ChatNote[]) => void;
  open: Set<string>;
  toggle: (id: string) => void;
  /** adds a note (optionally titled) and focuses its title, or its body when a title is given */
  addNote: (title?: string) => void;
  /** element id to focus after the next change to the notes */
  focusAfter: (id: string) => void;
}

/** The owner's extra notes: collapsible rows, starter topics when empty, a count and a cap. */
export default function ChatbotNotes({ uiLang, notes, setNotes, open, toggle, addNote, focusAfter }: Props) {
  const full = notes.length >= MAX_NOTES;
  const edit = (id: string, patch: Partial<ChatNote>) => setNotes(notes.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  return (
    <div className="field list cb-notes">
      <div className="cb-notes-head">
        <p className="list-title" id="cb-notes-title">{CB.yourNotes[uiLang]}</p>
        <span className={`cb-count${full ? " full" : ""}`} id="cb-notes-count">
          {fill(CB.notesCount[uiLang], { n: notes.length, max: MAX_NOTES })}
        </span>
      </div>
      <p className="hint">{CB.notesHint[uiLang]}</p>

      {notes.length === 0 && (
        <div className="cb-empty">
          <p id="cb-starters-label">{CB.emptyNotes[uiLang]}</p>
          <div className="chips cb-starters" role="group" aria-labelledby="cb-starters-label">
            {CB.starters.map((s) => (
              <button key={s.en} type="button" onClick={() => addNote(s[uiLang])}>+ {s[uiLang]}</button>
            ))}
          </div>
        </div>
      )}

      {notes.map((n, i) => {
        const name = n.title.trim() || `${CB.untitled[uiLang]} ${i + 1}`;
        const isOpen = open.has(n.id);
        const empty = !n.body.trim();
        return (
          // Same pattern as the inspector's list items: the remove button sits beside the
          // disclosure button, not inside it (a <summary> must not contain other controls).
          <div className="item ins-item" data-open={isOpen || undefined} key={n.id}>
            <div className="ins-item-head">
              <button type="button" id={`nh-${n.id}`} className="ins-toggle" aria-expanded={isOpen} aria-controls={`note-${n.id}`} onClick={() => toggle(n.id)}>
                <Icon name="back" size={14} />
                <span className="item-name">{name}</span>
                {empty && <span className="cb-flag">{CB2.noDetails[uiLang]}</span>}
              </button>
              <span className="item-tools">
                <button
                  type="button"
                  title={ui("remove", uiLang)}
                  aria-label={`${ui("remove", uiLang)}: ${name}`}
                  onClick={() => {
                    const next = notes[i + 1] ?? notes[i - 1];
                    focusAfter(next ? `nh-${next.id}` : "note-add");
                    setNotes(notes.filter((x) => x.id !== n.id));
                  }}
                ><Icon name="close" size={14} /></button>
              </span>
            </div>
            <div className="note-edit" id={`note-${n.id}`} hidden={!isOpen}>
              <label htmlFor={`nt-${n.id}`} className="cb-label">{ui("noteTitle", uiLang)}</label>
              <input
                id={`nt-${n.id}`}
                maxLength={NOTE_TITLE_MAX}
                value={n.title}
                aria-describedby={n.title.length >= NOTE_TITLE_MAX * 0.8 ? `ntc-${n.id}` : undefined}
                onChange={(e) => edit(n.id, { title: e.target.value.slice(0, NOTE_TITLE_MAX) })}
              />
              <Counter id={`ntc-${n.id}`} len={n.title.length} max={NOTE_TITLE_MAX} uiLang={uiLang} />
              <label htmlFor={`nb-${n.id}`} className="cb-label">{ui("noteBody", uiLang)}</label>
              <textarea
                id={`nb-${n.id}`}
                maxLength={NOTE_BODY_MAX}
                value={n.body}
                aria-describedby={empty ? `nbe-${n.id}` : n.body.length >= NOTE_BODY_MAX * 0.8 ? `nbc-${n.id}` : undefined}
                onChange={(e) => edit(n.id, { body: e.target.value.slice(0, NOTE_BODY_MAX) })}
              />
              {empty ? (
                <small id={`nbe-${n.id}`} className="cb-note-empty">{CB.emptyBody[uiLang]}</small>
              ) : (
                <Counter id={`nbc-${n.id}`} len={n.body.length} max={NOTE_BODY_MAX} uiLang={uiLang} />
              )}
            </div>
          </div>
        );
      })}

      <button
        type="button"
        id="note-add"
        className="btn small"
        aria-disabled={full || undefined}
        aria-describedby={full ? "cb-notes-full" : "cb-notes-count"}
        // aria-disabled (not disabled) keeps the button focusable so the reason stays reachable.
        onClick={() => !full && addNote()}
      >
        + {CB.addNote[uiLang]}
      </button>
      {full && <p className="hint cb-full" id="cb-notes-full" role="status">{fill(CB.notesFull[uiLang], { max: MAX_NOTES })}</p>}
    </div>
  );
}
