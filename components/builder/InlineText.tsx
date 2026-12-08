"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type React from "react";
import { BLOCK_MAP } from "@/lib/blocks";
import { BlockType, Lang } from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Inline text editing in the editor preview.
 *
 * The published blocks mark simple text with `data-ie="<field key>"` only when rendered in the editor
 * (ctx.inert). The preview body is `inert`, so hover and double-click are found by geometry on the
 * section frame. While a text is edited, its section body is made non-inert, the element is made
 * `contentEditable="plaintext-only"` (fallback: "true" with plain-text paste and no formatting keys),
 * and on commit the text is read (text nodes and line breaks only, never HTML), React's original
 * text nodes are put back, and the new value goes through the same block update as the panel.
 */

export type InlineKind = "text" | "long";

const TIP = { en: "Double-click to edit", zh: "双击即可编辑" };

/** Same caps as the panel's inputs (Inspector). */
export const inlineMax = (kind: InlineKind) => (kind === "long" ? 6000 : 500);

/** The kind of a top-level single-value text field of a section type, or null when it is not inline-editable. */
export function inlineField(type: BlockType, key: string): InlineKind | null {
  const f = BLOCK_MAP[type]?.fields.find((x) => x.key === key);
  return f && (f.kind === "text" || f.kind === "long") ? f.kind : null;
}

/** Normalises typed or pasted text: plain line breaks, no NBSPs; single-line fields get no line breaks; capped. */
export function cleanInline(raw: string, kind: InlineKind): string {
  let s = raw.replace(/\r\n?/g, "\n").replace(/ /g, " ").replace(/[​﻿]/g, "");
  if (kind === "text") s = s.replace(/\n+/g, " ");
  return s.slice(0, inlineMax(kind));
}

/** How much of `insert` fits when `selected` characters of a `current`-long value are replaced. */
export function fitInsert(currentLen: number, selectedLen: number, insert: string, max: number): string {
  const room = Math.max(0, max - (currentLen - selectedLen));
  return insert.slice(0, room);
}

const asL = (v: any): { en: string; zh: string } =>
  v && typeof v === "object" ? { en: v.en ?? "", zh: v.zh ?? "" } : { en: String(v ?? ""), zh: String(v ?? "") };

/** Block data with one language of a text field replaced; the same object when nothing changes. */
export function applyInline<T extends Record<string, any>>(data: T, key: string, lang: Lang, text: string): T {
  const cur = asL(data[key]);
  if (cur[lang] === text) return data;
  return { ...data, [key]: { ...cur, [lang]: text } };
}

/** Reads what is shown in an edited element as plain text: text nodes, and <br>/block children as line breaks. */
function readText(el: Node): string {
  let out = "";
  el.childNodes.forEach((n, i) => {
    if (n.nodeType === Node.TEXT_NODE) out += n.nodeValue ?? "";
    else if (n.nodeName === "BR") out += "\n";
    else if (n.nodeType === Node.ELEMENT_NODE) {
      const block = n.nodeName === "DIV" || n.nodeName === "P";
      if (block && i > 0 && !out.endsWith("\n")) out += "\n";
      out += readText(n);
    }
  });
  return out;
}

/** The editable text element under a screen point inside a section frame (works under the scaled preview). */
function hitText(frame: HTMLElement, x: number, y: number): HTMLElement | null {
  for (const el of frame.querySelectorAll<HTMLElement>("[data-ie]")) {
    for (const r of el.getClientRects()) {
      if (x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2) return el;
    }
  }
  return null;
}

function caretAt(x: number, y: number): Range | null {
  const d = document as any;
  if (typeof d.caretPositionFromPoint === "function") {
    const p = d.caretPositionFromPoint(x, y);
    if (!p) return null;
    const r = document.createRange();
    r.setStart(p.offsetNode, p.offset);
    return r;
  }
  return typeof d.caretRangeFromPoint === "function" ? d.caretRangeFromPoint(x, y) : null;
}

function insertPlain(el: HTMLElement, s: string) {
  if (!s) return;
  // execCommand keeps the browser's own undo stack for the field; fall back to a direct insert.
  if (document.execCommand?.("insertText", false, s)) return;
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !el.contains(sel.anchorNode)) return;
  const r = sel.getRangeAt(0);
  r.deleteContents();
  const t = document.createTextNode(s);
  r.insertNode(t);
  r.setStartAfter(t);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
}

const selectedLen = (el: HTMLElement) => {
  const sel = window.getSelection();
  return sel && sel.rangeCount && el.contains(sel.anchorNode) ? sel.toString().length : 0;
};

interface Editing {
  id: string;
  type: BlockType;
  key: string;
  kind: InlineKind;
  lang: Lang;
  /** Where the double-click was, to place the caret; absent when started from the keyboard (selects all). */
  x?: number;
  y?: number;
}

export interface FrameHandlers {
  onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerLeave: (e: React.PointerEvent<HTMLDivElement>) => void;
  onDoubleClick: (e: React.MouseEvent<HTMLDivElement>) => void;
  onClick: (e: React.MouseEvent<HTMLDivElement>) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void;
}

interface Options {
  /** Off on the phone editor layout, while dragging and while history is locked. */
  enabled: boolean;
  /** Preview language: the language that is edited. */
  lang: Lang;
  uiLang: Lang;
  labelOf: (type: BlockType, key: string) => string;
  onCommit: (id: string, key: string, lang: Lang, text: string) => void;
}

export function useInlineEdit({ enabled, lang, uiLang, labelOf, onCommit }: Options) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const opts = useRef({ uiLang, labelOf, onCommit });
  useLayoutEffect(() => {
    opts.current = { uiLang, labelOf, onCommit };
  });
  const hover = useRef<{ el: HTMLElement; frame: HTMLElement } | null>(null);
  /** Last text clicked in a section, so Enter on the selected section edits it. */
  const current = useRef<HTMLElement | null>(null);

  const clearHover = () => {
    const h = hover.current;
    if (!h) return;
    h.el.removeAttribute("data-ie-hover");
    h.frame.removeAttribute("title");
    h.frame.removeAttribute("data-ie-over");
    hover.current = null;
  };
  const setCurrent = (el: HTMLElement | null) => {
    if (current.current && current.current !== el) current.current.removeAttribute("data-ie-current");
    current.current = el;
    el?.setAttribute("data-ie-current", "");
  };

  useLayoutEffect(() => {
    if (!editing) return;
    const frame = document.getElementById(`w-${editing.id}`);
    const el = frame?.querySelector<HTMLElement>(`[data-ie="${CSS.escape(editing.key)}"]`);
    if (!frame || !el) {
      queueMicrotask(() => setEditing(null));
      return;
    }
    const { kind } = editing;
    const max = inlineMax(kind);
    // React owns these text nodes: keep them to put back before the state update re-renders the element.
    const nodes = Array.from(el.childNodes);
    const vals = nodes.map((n) => n.nodeValue);
    const before = readText(el);
    let plain = true;
    try {
      el.contentEditable = "plaintext-only";
      plain = el.contentEditable === "plaintext-only";
    } catch {
      plain = false;
    }
    if (!plain) el.contentEditable = "true";
    el.setAttribute("data-ie-editing", "");
    el.setAttribute("role", "textbox");
    el.setAttribute("aria-label", opts.current.labelOf(editing.type, editing.key));
    if (kind === "long") el.setAttribute("aria-multiline", "true");
    el.spellcheck = true;
    el.focus({ preventScroll: true });
    const sel = window.getSelection();
    if (sel) {
      const r = editing.x != null && editing.y != null ? caretAt(editing.x, editing.y) : null;
      sel.removeAllRanges();
      if (r && el.contains(r.startContainer)) sel.addRange(r);
      else {
        const all = document.createRange();
        all.selectNodeContents(el);
        sel.addRange(all);
      }
    }

    let done = false;
    const finish = (commit: boolean, refocus: boolean) => {
      if (done) return;
      done = true;
      const text = cleanInline(readText(el), kind);
      el.removeEventListener("keydown", onKey);
      el.removeEventListener("beforeinput", onBeforeInput);
      el.removeEventListener("paste", onPaste);
      el.removeEventListener("drop", onDrop);
      el.removeEventListener("blur", onBlur);
      el.removeEventListener("pointerdown", stop);
      el.removeAttribute("contenteditable");
      el.removeAttribute("data-ie-editing");
      el.removeAttribute("role");
      el.removeAttribute("aria-label");
      el.removeAttribute("aria-multiline");
      el.removeAttribute("spellcheck");
      const s = window.getSelection();
      if (s && s.rangeCount && el.contains(s.anchorNode)) s.removeAllRanges();
      el.replaceChildren(...nodes);
      nodes.forEach((n, i) => {
        if (n.nodeType === Node.TEXT_NODE) n.nodeValue = vals[i];
      });
      setEditing(null);
      if (commit && text !== before) opts.current.onCommit(editing.id, editing.key, editing.lang, text);
      if (refocus) frame.focus({ preventScroll: true });
    };
    const stop = (e: Event) => e.stopPropagation();
    const onKey = (e: KeyboardEvent) => {
      // Nothing typed here reaches the section shortcuts or the editor's undo/redo; the field's own undo applies.
      e.stopPropagation();
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Escape") {
        e.preventDefault();
        finish(false, true);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (kind === "text") {
          if (!e.shiftKey) finish(true, true);
        } else if (e.ctrlKey || e.metaKey) finish(true, true);
        else if (readText(el).length - selectedLen(el) < max) insertPlain(el, "\n");
      } else if (!plain && (e.ctrlKey || e.metaKey) && ["b", "i", "u"].includes(e.key.toLowerCase())) e.preventDefault();
    };
    const onBeforeInput = (e: InputEvent) => {
      const t = e.inputType;
      if (!t.startsWith("insert") || t === "insertCompositionText" || t === "insertFromPaste") return;
      if (t === "insertParagraph" || t === "insertLineBreak") {
        if (kind === "text") e.preventDefault();
        return;
      }
      if (t.startsWith("insertFrom")) {
        e.preventDefault();
        return;
      }
      const add = e.data?.length ?? 0;
      if (add && readText(el).length - selectedLen(el) + add > max) e.preventDefault();
    };
    const onPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      const s = cleanInline(e.clipboardData?.getData("text/plain") ?? "", kind);
      insertPlain(el, fitInsert(readText(el).length, selectedLen(el), s, max));
    };
    const onDrop = (e: DragEvent) => e.preventDefault();
    const onBlur = () => {
      // Switching to another window keeps the edit open; anything else commits.
      if (!document.hasFocus()) return;
      finish(true, false);
    };
    el.addEventListener("keydown", onKey);
    el.addEventListener("beforeinput", onBeforeInput);
    el.addEventListener("paste", onPaste);
    el.addEventListener("drop", onDrop);
    el.addEventListener("blur", onBlur);
    el.addEventListener("pointerdown", stop);
    return () => {
      if (done) return;
      // Unmounted or the section went away mid-edit: put React's nodes back without committing.
      done = true;
      el.removeEventListener("keydown", onKey);
      el.removeEventListener("beforeinput", onBeforeInput);
      el.removeEventListener("paste", onPaste);
      el.removeEventListener("drop", onDrop);
      el.removeEventListener("blur", onBlur);
      el.removeEventListener("pointerdown", stop);
      el.removeAttribute("contenteditable");
      el.removeAttribute("data-ie-editing");
      el.replaceChildren(...nodes);
      nodes.forEach((n, i) => {
        if (n.nodeType === Node.TEXT_NODE) n.nodeValue = vals[i];
      });
    };
  }, [editing]);

  const start = (id: string, type: BlockType, el: HTMLElement, x?: number, y?: number) => {
    const key = el.dataset.ie ?? "";
    const kind = inlineField(type, key);
    if (!kind) return false;
    clearHover();
    setCurrent(null);
    setEditing({ id, type, key, kind, lang, x, y });
    return true;
  };

  /** Handlers for a section frame; undefined when inline editing is off. */
  const frameHandlers = (id: string, type: BlockType, selected: boolean): FrameHandlers | undefined => {
    if (!enabled) return undefined;
    return {
      onPointerMove: (e) => {
        if (editing || e.pointerType === "touch" || e.buttons) return clearHover();
        const frame = e.currentTarget;
        const el = hitText(frame, e.clientX, e.clientY);
        if (el === hover.current?.el) return;
        clearHover();
        if (!el || !inlineField(type, el.dataset.ie ?? "")) return;
        el.setAttribute("data-ie-hover", "");
        frame.setAttribute("data-ie-over", "");
        frame.title = TIP[opts.current.uiLang];
        hover.current = { el, frame };
      },
      onPointerLeave: () => clearHover(),
      onClick: (e) => {
        if (editing) {
          e.preventDefault();
          return;
        }
        const el = hitText(e.currentTarget, e.clientX, e.clientY);
        setCurrent(el && inlineField(type, el.dataset.ie ?? "") ? el : null);
      },
      onDoubleClick: (e) => {
        if (editing) return;
        const el = hitText(e.currentTarget, e.clientX, e.clientY);
        if (el && start(id, type, el, e.clientX, e.clientY)) e.preventDefault();
      },
      onKeyDown: (e) => {
        if (editing || !selected || e.key !== "Enter" || e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        const el = current.current;
        if (!el || !e.currentTarget.contains(el)) return;
        e.preventDefault();
        start(id, type, el);
      },
    };
  };

  return { editingId: editing?.id ?? null, frameHandlers };
}
