/** Pure document helpers for the builder (no React). */
import { arrayMove } from "@dnd-kit/sortable";
import { Block, BlockType, defaultChat, Lang, newId, SiteDoc } from "@/lib/types";
import type { Op } from "@/lib/copilot";

/** Matches the server's cap in parseDoc; a longer draft is rejected and can never be saved or published. */
export const MAX_BLOCKS = 60;
/** The "typical layout" offered on an empty page. */
export const LAYOUT: BlockType[] = ["hero", "about", "services", "contact"];
/** Drag ids: palette items are "new:<type>"; the drop zone after the last section is END. */
export const NEW = "new:";
export const END = "canvas-end";

/** Gives copied list items fresh ids so the copy can be edited independently. */
export function cloneBlock(b: Block): Block {
  const data = structuredClone(b.data);
  for (const v of Object.values(data)) if (Array.isArray(v)) v.forEach((it) => it && typeof it === "object" && (it.id = newId()));
  return { id: newId(), type: b.type, data, ...(b.hidden ? { hidden: true as const } : {}) };
}

/** Hides a visible section or shows a hidden one; `hidden` is dropped (not set to false) when shown. */
export function toggleHidden(blocks: Block[], id: string): Block[] {
  return blocks.map((b) => {
    if (b.id !== id) return b;
    if (!b.hidden) return { ...b, hidden: true as const };
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { hidden, ...rest } = b;
    return rest;
  });
}

/** Inserts `blk` before the section `before` (or at the end), unless the page is full. */
export function insertBlock(blocks: Block[], blk: Block, before: string | null): Block[] {
  if (blocks.length >= MAX_BLOCKS) return blocks;
  const i = before ? blocks.findIndex((b) => b.id === before) : -1;
  const next = [...blocks];
  next.splice(i < 0 ? next.length : i, 0, blk);
  return next;
}

/** Drops section `active` on `over` (a section id or END). Unknown ids leave the list as is. */
export function reorder(blocks: Block[], active: string, over: string): Block[] {
  const from = blocks.findIndex((b) => b.id === active);
  const to = over === END ? blocks.length - 1 : blocks.findIndex((b) => b.id === over);
  return from < 0 || to < 0 ? blocks : arrayMove(blocks, from, to);
}

/** Replaces one section's data. */
export function setBlockData(blocks: Block[], id: string, data: Block["data"]): Block[] {
  return blocks.map((b) => (b.id === id ? { ...b, data } : b));
}

/** Applies the AI builder's changes to a draft. */
export function applyOps(d: SiteDoc, ops: Op[]): SiteDoc {
  let next = { ...d, blocks: [...d.blocks] };
  for (const o of ops) {
    if (o.op === "add") {
      if (next.blocks.length >= MAX_BLOCKS) continue;
      const i = o.before ? next.blocks.findIndex((b) => b.id === o.before) : -1;
      next.blocks.splice(i < 0 ? next.blocks.length : i, 0, o.block);
    } else if (o.op === "update") next.blocks = next.blocks.map((b) => (b.id === o.id ? { ...b, data: o.data } : b));
    else if (o.op === "remove") next.blocks = next.blocks.filter((b) => b.id !== o.id);
    else if (o.op === "move") {
      const b = next.blocks.find((x) => x.id === o.id);
      if (!b) continue;
      const rest = next.blocks.filter((x) => x.id !== o.id);
      const i = o.before ? rest.findIndex((x) => x.id === o.before) : -1;
      rest.splice(i < 0 ? rest.length : i, 0, b);
      next.blocks = rest;
    } else if (o.op === "site") {
      const c = next.chat ?? defaultChat();
      next = {
        ...next,
        name: o.name ?? next.name,
        theme: { ...next.theme, primary: o.colour ?? next.theme.primary, dark: o.dark ?? next.theme.dark },
        whatsapp: o.whatsapp ?? next.whatsapp,
        ...(o.whatsappMsg ? { whatsappMsg: o.whatsappMsg } : {}),
        ...(o.greeting ? { chat: { ...c, greeting: o.greeting } } : {}),
      };
    } else if (o.op === "note") {
      const c = next.chat ?? defaultChat();
      if (c.notes.length < 40) next = { ...next, chat: { ...c, notes: [...c.notes, { id: newId(), title: o.title, body: o.body }] } };
    }
  }
  return next;
}

/** The section to scroll to after AI changes: the first one added or updated. */
export function firstTouched(ops: Op[]): string | null {
  const first = ops.find((o) => o.op === "add" || o.op === "update");
  return first?.op === "add" ? first.block.id : first?.op === "update" ? first.id : null;
}

/**
 * Everything a section's rendering reads from the doc besides its own block (see RenderBlock in
 * components/site/Blocks.tsx: kind, name, WhatsApp link, and the contact section the CTAs point to).
 * While this key is unchanged a section's preview depends only on its block, so it can skip re-rendering.
 */
export function sectionCtxKey(doc: SiteDoc, lang: Lang, slug: string): string {
  const contact = doc.blocks.find((b) => b.type === "contact")?.id ?? null;
  return JSON.stringify([lang, slug, doc.kind ?? null, doc.name, doc.whatsapp, doc.whatsappMsg ?? null, contact]);
}

/** Undo/redo shortcut direction for a keydown: -1 undo, 1 redo, 0 none. */
export function historyKeyDir(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }): -1 | 0 | 1 {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return 0;
  const k = e.key.toLowerCase();
  return k === "z" ? (e.shiftKey ? 1 : -1) : k === "y" && e.ctrlKey && !e.shiftKey ? 1 : 0;
}
