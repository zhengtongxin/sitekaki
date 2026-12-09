"use client";

import { Dispatch, RefObject, SetStateAction, useEffect, useRef, useState } from "react";
import { arrayMove } from "@dnd-kit/sortable";
import { BLOCK_MAP, createBlock } from "@/lib/blocks";
import { Block, BlockType, Lang, pick, SiteDoc } from "@/lib/types";
import { cloneBlock, insertBlock, LAYOUT, MAX_BLOCKS, toggleHidden } from "./docOps";
import { SAY } from "./strings";

/** Smooth scrolling, unless the owner asked the system for reduced motion. */
export const scrollBehavior = (): ScrollBehavior =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

export const scrollToSection = (id: string, block: ScrollLogicalPosition, delay: number) =>
  setTimeout(() => document.getElementById(`w-${id}`)?.scrollIntoView({ block, behavior: scrollBehavior() }), delay);

/**
 * Hide/show reaches the canvas toolbar and the phone action row through this slot, which the mounted
 * editor's useSectionOps fills on every render (one editor per page). Builder.tsx does not pass it as a
 * prop yet; when it does, CanvasActions can carry it like move/remove and this slot can go.
 */
export const sectionHide: { toggle: ((id: string) => void) | null } = { toggle: null };

interface Options {
  doc: SiteDoc;
  docRef: RefObject<SiteDoc>;
  setDoc: Dispatch<SetStateAction<SiteDoc>>;
  sel: string | null;
  setSel: Dispatch<SetStateAction<string | null>>;
  phone: boolean;
  uiLang: Lang;
  /** Keyboard shortcuts are off while history is locked (publish check open). */
  locked: boolean;
  /** Shows the inspector tab (desktop only; called after an insert). */
  openEdit: () => void;
  /** A section was inserted from the page: reset the AI rewrite state. */
  onInserted: () => void;
}

/**
 * Section operations (insert, move, duplicate, remove, starter layout, keyboard shortcuts) with their
 * focus management and screen-reader announcements.
 */
export function useSectionOps({ doc, docRef, setDoc, sel, setSel, phone, uiLang, locked, openEdit, onInserted }: Options) {
  const setBlocks = (fn: (b: Block[]) => Block[]) => setDoc((d) => ({ ...d, blocks: fn(d.blocks) }));

  // After a section is removed, keep keyboard focus on the canvas instead of losing it to <body>.
  const removeFocus = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const target = removeFocus.current;
    if (target === undefined) return;
    removeFocus.current = undefined;
    const el = target ? document.querySelector<HTMLElement>(`#w-${window.CSS.escape(target)} .blk-handle`) : null;
    (el ?? document.querySelector<HTMLElement>(".bld-canvas"))?.focus();
  }, [doc.blocks]);

  useEffect(() => {
    if (sel) document.getElementById(`w-${sel}`)?.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
  }, [sel]);

  // Live region: the counter makes a repeated message be read again.
  const [said, setSaid] = useState({ n: 0, text: "" });
  const say = (m: { en: string; zh: string }, x = "") => setSaid((p) => ({ n: p.n + 1, text: pick(m, uiLang).replace("{x}", x) }));
  const labelOf = (b: Block | undefined) => (b ? pick(BLOCK_MAP[b.type].label, uiLang) : "");

  // After an insert or a move, put focus on the section (its drag handle on desktop) and show it.
  const focusAfter = useRef<{ id: string; el: Element | null } | null>(null);
  useEffect(() => {
    const f = focusAfter.current;
    if (!f) return;
    focusAfter.current = null;
    const frame = document.getElementById(`w-${f.id}`);
    if (!frame) return;
    const el = f.el && f.el.isConnected && frame.contains(f.el) ? (f.el as HTMLElement) : (frame.querySelector<HTMLElement>(".blk-handle, .blk-pick") ?? frame);
    if (document.activeElement !== el) el.focus({ preventScroll: true });
    frame.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
  }, [doc.blocks]);

  /** Inserts a new section before `before` (or at the end) and selects it; null when the page is full. */
  const insert = (type: BlockType, before: string | null): string | null => {
    if (docRef.current.blocks.length >= MAX_BLOCKS) return null;
    const blk = createBlock(type);
    setBlocks((blocks) => insertBlock(blocks, blk, before));
    setSel(blk.id);
    return blk.id;
  };

  /** Inserts a new section so it ends up at `index`, selects it and brings it into view. */
  const insertAt = (type: BlockType, index: number) => {
    const before = docRef.current.blocks[index]?.id ?? null;
    const id = insert(type, before);
    if (!id) return null;
    if (!phone) openEdit();
    onInserted();
    say(SAY.added, pick(BLOCK_MAP[type].label, uiLang));
    focusAfter.current = { id, el: null };
    scrollToSection(id, "center", 80);
    return id;
  };

  // Shared by the block toolbar (desktop) and the floating action row (phone).
  const move = (i: number, d: number) => {
    const b = doc.blocks[i];
    if (!b || i + d < 0 || i + d >= doc.blocks.length) return;
    // Moving re-orders the DOM, which can drop focus; put it back on the same element afterwards.
    const active = document.activeElement;
    if (active && document.getElementById(`w-${b.id}`)?.contains(active)) focusAfter.current = { id: b.id, el: active };
    else scrollToSection(b.id, "nearest", 0);
    setBlocks((blocks) => arrayMove(blocks, i, i + d));
    say(d < 0 ? SAY.up : SAY.down, labelOf(b));
  };
  const duplicate = (i: number) => {
    if (doc.blocks.length >= MAX_BLOCKS) return;
    const b = doc.blocks[i];
    if (!b) return;
    const copy = cloneBlock(b);
    setBlocks((blocks) => (blocks.length >= MAX_BLOCKS ? blocks : [...blocks.slice(0, i + 1), copy, ...blocks.slice(i + 1)]));
    setSel(copy.id);
  };
  const remove = (i: number) => {
    const b = doc.blocks[i];
    if (!b) return;
    removeFocus.current = phone ? null : (doc.blocks[i + 1] ?? doc.blocks[i - 1])?.id ?? null;
    setBlocks((blocks) => blocks.filter((x) => x.id !== b.id));
    if (sel === b.id) setSel(null);
    say(SAY.removed, labelOf(b));
  };
  /** Hides a section from visitors (or shows it again). Goes through setDoc, so undo/redo and autosave see it. */
  const toggleHide = (id: string) => {
    const b = docRef.current.blocks.find((x) => x.id === id);
    if (!b) return;
    setBlocks((blocks) => toggleHidden(blocks, id));
    say(b.hidden ? SAY.shown : SAY.hidden, labelOf(b));
  };
  useEffect(() => {
    sectionHide.toggle = toggleHide;
  });
  useEffect(() => () => {
    sectionHide.toggle = null;
  }, []);
  /** Alt+Arrow moves the selected section; Delete/Backspace removes it, but only from the section frame itself. */
  const onSectionKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const selected = doc.blocks.find((b) => b.id === sel);
    if (!selected || locked || e.defaultPrevented) return;
    const t = e.target as HTMLElement;
    if (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
    const i = doc.blocks.findIndex((b) => b.id === selected.id);
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      move(i, e.key === "ArrowUp" ? -1 : 1);
      return;
    }
    if ((e.key === "Delete" || e.key === "Backspace") && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const frame = document.getElementById(`w-${selected.id}`);
      if (!frame || (t !== frame && !((t.classList.contains("blk-handle") || t.classList.contains("blk-pick")) && frame.contains(t)))) return;
      e.preventDefault();
      remove(i);
    }
  };
  /** Empty page: adds the typical four-section layout. */
  const startLayout = () => {
    const blks = LAYOUT.map((t) => createBlock(t));
    setBlocks((blocks) => (blocks.length + blks.length > MAX_BLOCKS ? blocks : [...blocks, ...blks]));
    setSel(blks[0].id);
    if (!phone) openEdit();
    say(SAY.layout);
    focusAfter.current = { id: blks[0].id, el: null };
  };

  return { said, insert, insertAt, move, duplicate, remove, toggleHide, onSectionKey, startLayout };
}
