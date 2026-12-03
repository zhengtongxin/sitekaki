import { Field } from "./blocks";

/* eslint-disable @typescript-eslint/no-explicit-any */

const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : typeof v === "number" ? String(v) : "");
const both = (v: any, max: number) => (typeof v === "string" ? { en: text(v, max), zh: text(v, max) } : { en: text(v?.en, max), zh: text(v?.zh, max) });

/**
 * Keeps only what a component's field list allows, with each value forced to
 * its kind and a length limit. Run on everything a browser asks to store, so a
 * crafted request cannot put unexpected shapes into a site.
 */
export function sanitizeData(fields: Field[], input: any): Record<string, any> {
  const out: Record<string, any> = {};
  if (!input || typeof input !== "object") return out;
  for (const f of fields) {
    if (!(f.key in input)) continue;
    const v = input[f.key];
    if (f.kind === "text") out[f.key] = both(v, 500);
    else if (f.kind === "long") out[f.key] = both(v, 6000);
    else if (f.kind === "plain") out[f.key] = text(v, 600);
    else if (f.kind === "toggle") out[f.key] = !!v;
    else if (f.kind === "rating") out[f.key] = Math.max(1, Math.min(5, Math.round(Number(v)) || 5));
    else if (f.kind === "list") {
      out[f.key] = (Array.isArray(v) ? v : []).slice(0, 60).map((item) => ({
        ...sanitizeData(f.fields ?? [], item),
        id: text(item?.id, 24).replace(/[^\w-]/g, ""),
      }));
    }
  }
  return out;
}
