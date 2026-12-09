import { BLOCK_MAP, Field } from "./blocks";
import { SiteDoc } from "./types";
import { visibleDoc } from "./visible";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Turns a site into the knowledge its AI assistant answers from: one chunk per
 * page section (in both languages) plus one per note the owner added.
 * The approach follows KnowledgeBot Studio: answer only from the business's
 * own material, pick the most relevant pieces when there is too much to send,
 * and strip personal details before anything is stored.
 */
export interface Chunk {
  title: string;
  text: string;
}

function fieldLines(fields: Field[], data: Record<string, any>, indent = ""): string[] {
  const out: string[] = [];
  for (const f of fields) {
    const v = data?.[f.key];
    if (v == null || v === "") continue;
    const label = f.label.en;
    if (f.kind === "text" || f.kind === "long") {
      const en = String(v.en ?? "").trim();
      const zh = String(v.zh ?? "").trim();
      if (!en && !zh) continue;
      out.push(`${indent}${label}: ${en}${zh && zh !== en ? ` | 中文: ${zh}` : ""}`);
    } else if (f.kind === "plain" || f.kind === "rating") {
      // URLs are not useful answers. The field's format decides; the label is only a fallback for fields without one.
      if (f.format === "image" || f.format === "link" || (!f.format && /link|photo|image/i.test(label))) continue;
      out.push(`${indent}${label}: ${v}`);
    } else if (f.kind === "list" && Array.isArray(v)) {
      v.forEach((item, i) => {
        out.push(`${indent}${f.itemLabel?.en ?? "Item"} ${i + 1}:`);
        out.push(...fieldLines(f.fields ?? [], item, indent + "  "));
      });
    }
  }
  return out;
}

/** Hidden sections are left out: the assistant must not answer visitors from content they cannot see. */
export function siteChunks(input: SiteDoc): Chunk[] {
  const doc = visibleDoc(input);
  const chunks: Chunk[] = [
    {
      title: doc.kind === "personal" ? "Person" : "Business",
      text: [
        `${doc.kind === "personal" ? "Name" : "Business name"}: ${doc.name.en}${doc.name.zh && doc.name.zh !== doc.name.en ? ` | 中文: ${doc.name.zh}` : ""}`,
        doc.whatsapp ? `WhatsApp number: +${doc.whatsapp}` : "",
      ].filter(Boolean).join("\n"),
    },
  ];
  for (const b of doc.blocks) {
    const def = BLOCK_MAP[b.type];
    if (!def || b.type === "reviews" || b.type === "gallery") continue;
    const lines = fieldLines(def.fields, b.data);
    if (lines.length) chunks.push({ title: def.label.en, text: lines.join("\n") });
  }
  for (const n of doc.chat?.notes ?? []) {
    if (n.body.trim()) chunks.push({ title: n.title.trim() || "Note", text: n.body.trim() });
  }
  return chunks;
}

const STOP = new Set("a an the is are was were be to of in on at for and or do does did you your we our i my me it this that with can could would how what when where which who".split(" "));

/** Words for Latin text, overlapping character pairs for Chinese. */
export function tokens(text: string): string[] {
  const out: string[] = [];
  const lower = text.toLowerCase();
  for (const w of lower.match(/[a-z0-9$]+/g) ?? []) {
    if (!STOP.has(w) && w.length > 1) out.push(w.replace(/(ing|es|s)$/, ""));
  }
  for (const run of lower.match(/[一-鿿]+/g) ?? []) {
    if (run.length === 1) out.push(run);
    for (let i = 0; i < run.length - 1; i++) out.push(run.slice(i, i + 2));
  }
  return out;
}

/**
 * Small sites are sent whole. Larger ones are ranked against the question and
 * the best chunks are sent until the size budget is used.
 */
export function selectChunks(question: string, chunks: Chunk[], budget = 16000): Chunk[] {
  const size = (c: Chunk) => c.title.length + c.text.length + 8;
  if (chunks.reduce((n, c) => n + size(c), 0) <= budget) return chunks;
  const q = new Set(tokens(question));
  const scored = chunks.map((c, i) => {
    const t = tokens(`${c.title} ${c.text}`);
    let hits = 0;
    for (const tok of new Set(t)) if (q.has(tok)) hits += 1;
    return { c, i, score: hits / Math.sqrt(t.length + 20) + (i === 0 ? 1 : 0) };
  });
  scored.sort((a, b) => b.score - a.score);
  const picked: typeof scored = [];
  let used = 0;
  for (const s of scored) {
    if (used + size(s.c) > budget) continue;
    picked.push(s);
    used += size(s.c);
  }
  return picked.sort((a, b) => a.i - b.i).map((s) => s.c);
}

/** Masks emails, phone numbers and Singapore NRIC/FIN numbers before a question is stored. */
export function redact(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]")
    .replace(/\b[STFGM]\d{7}[A-Z]\b/gi, "[id]")
    .replace(/\+?\d(?:[\s-]?\d){7,14}/g, "[phone]");
}
