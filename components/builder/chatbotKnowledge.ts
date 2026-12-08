/** What the chat assistant already knows from the page, derived with lib/knowledge.ts's own rules. */
import { BLOCK_MAP } from "@/lib/blocks";
import { siteChunks } from "@/lib/knowledge";
import { L, SiteDoc } from "@/lib/types";

export interface KnownSection {
  id: string;
  label: L;
  /** the section's repeating list (services, questions, hours…) and how many entries it has */
  list?: { label: L; n: number };
}

export interface PageKnowledge {
  /** business/person name and WhatsApp number (always sent) */
  basics: { name: boolean; whatsapp: boolean };
  sections: KnownSection[];
  /** sections on the page that give the assistant nothing (reviews, gallery, or empty) */
  skipped: L[];
}

export function pageKnowledge(doc: SiteDoc): PageKnowledge {
  // Notes are shown separately, so leave them out here.
  const base: SiteDoc = { ...doc, chat: undefined };
  const sections: KnownSection[] = [];
  const skipped: L[] = [];
  for (const b of doc.blocks) {
    const def = BLOCK_MAP[b.type];
    if (!def) continue;
    // siteChunks always returns the basics chunk first; a second chunk means this section is used.
    if (siteChunks({ ...base, blocks: [b] }).length < 2) {
      skipped.push(def.label);
      continue;
    }
    const lf = def.fields.find((f) => f.kind === "list");
    const items = lf ? b.data?.[lf.key] : undefined;
    sections.push({
      id: b.id,
      label: def.label,
      ...(lf && Array.isArray(items) && items.length ? { list: { label: lf.label, n: items.length } } : {}),
    });
  }
  return {
    basics: { name: !!(doc.name.en.trim() || doc.name.zh.trim()), whatsapp: !!doc.whatsapp },
    sections,
    skipped,
  };
}
