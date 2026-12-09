import { Block, SiteDoc } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Link fields that may point at a section of the same page ("#b-<id>", "/s/<slug>#b-<id>"). */
const LINK_KEYS = ["linkUrl", "url"];

const anchorTo = (v: unknown, hidden: Set<string>): boolean => {
  if (typeof v !== "string") return false;
  const m = /#b-([\w-]+)\s*$/.exec(v);
  return !!m && hidden.has(m[1]);
};

/** Blanks link fields (top level and in list items) that point at a hidden section; returns the same object when none do. */
function unlink(data: Record<string, any>, hidden: Set<string>): Record<string, any> {
  let out = data;
  for (const [k, v] of Object.entries(data ?? {})) {
    if (LINK_KEYS.includes(k) && anchorTo(v, hidden)) {
      if (out === data) out = { ...data };
      out[k] = "";
    } else if (Array.isArray(v)) {
      let changed = false;
      const items = v.map((it) => {
        if (!it || typeof it !== "object") return it;
        const next = unlink(it, hidden);
        if (next !== it) changed = true;
        return next;
      });
      if (changed) {
        if (out === data) out = { ...data };
        out[k] = items;
      }
    }
  }
  return out;
}

/**
 * What visitors (and their proxies: share card, metadata, the chat assistant, the draft preview) see:
 * the doc without hidden sections. Returns the same object when nothing is hidden.
 *
 * Links that point at a hidden section ("…#b-<id>") are blanked rather than left as dead anchors;
 * an empty announcement link then falls back to the enquiry form or WhatsApp, as it does when the owner leaves it empty.
 */
export function visibleDoc(doc: SiteDoc): SiteDoc {
  if (!doc.blocks.some((b) => b.hidden)) return doc;
  const hidden = new Set(doc.blocks.filter((b) => b.hidden).map((b) => b.id));
  const blocks: Block[] = doc.blocks
    .filter((b) => !b.hidden)
    .map((b) => {
      const data = unlink(b.data, hidden);
      return data === b.data ? b : { ...b, data };
    });
  return { ...doc, blocks };
}

/** How many sections are hidden from visitors. */
export const hiddenCount = (doc: SiteDoc): number => doc.blocks.filter((b) => b.hidden).length;
