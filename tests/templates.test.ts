import { describe, expect, it } from "vitest";
import { BLOCK_MAP } from "@/lib/blocks";
import { checkSite } from "@/lib/check";
import { TEMPLATE_IDS, TEMPLATE_META, templateDoc } from "@/lib/templates";
import { parseDoc } from "@/lib/validate";

/* eslint-disable @typescript-eslint/no-explicit-any */

const isL = (v: any) => !!v && typeof v === "object" && typeof v.en === "string" && typeof v.zh === "string";

/** Every bilingual text in a doc, with a path for readable failures. */
function texts(doc: any): [string, { en: string; zh: string }][] {
  const out: [string, { en: string; zh: string }][] = [["name", doc.name], ["chat.greeting", doc.chat?.greeting]];
  if (doc.whatsappMsg) out.push(["whatsappMsg", doc.whatsappMsg]);
  const walk = (obj: any, path: string) => {
    for (const [k, v] of Object.entries(obj ?? {})) {
      if (isL(v)) out.push([`${path}.${k}`, v as any]);
      else if (Array.isArray(v)) v.forEach((item, i) => walk(item, `${path}.${k}[${i}]`));
    }
  };
  doc.blocks.forEach((b: any) => walk(b.data, `${b.type}`));
  return out;
}

/** Every id in a doc: sections, list items and chat notes. */
function ids(doc: any): string[] {
  const out: string[] = [];
  for (const b of doc.blocks) {
    out.push(b.id);
    for (const v of Object.values(b.data)) if (Array.isArray(v)) v.forEach((i: any) => out.push(i.id));
  }
  (doc.chat?.notes ?? []).forEach((n: any) => out.push(n.id));
  return out;
}

it("has eight templates with unique ids and distinct looks", () => {
  expect(TEMPLATE_IDS).toHaveLength(8);
  expect(new Set(TEMPLATE_IDS).size).toBe(8);
  const looks = TEMPLATE_META.map((t) => `${t.theme.primary}|${t.theme.font}|${t.theme.radius}|${t.theme.hero}`);
  expect(new Set(looks).size).toBe(8);
  expect(new Set(TEMPLATE_META.map((t) => t.theme.primary)).size).toBe(8);
});

describe.each(TEMPLATE_IDS.map((id) => [id]))("template %s", (id) => {
  const doc = templateDoc(id, "Sample Co");

  it("passes parseDoc unchanged", () => {
    const parsed = parseDoc(doc);
    expect(parsed).not.toBeNull();
    expect(parsed).toEqual(doc);
    expect(parseDoc(parsed)).toEqual(parsed);
  });

  it("stays within limits and uses only registry sections and fields", () => {
    expect(doc.blocks.length).toBeGreaterThan(3);
    expect(doc.blocks.length).toBeLessThanOrEqual(60);
    expect(JSON.stringify(doc).length).toBeLessThan(400_000);
    expect(doc.chat!.notes.length).toBeLessThanOrEqual(40);
    expect(doc.chat!.greeting.en.length).toBeLessThanOrEqual(200);
    expect(doc.chat!.greeting.zh.length).toBeLessThanOrEqual(200);
    for (const b of doc.blocks) {
      const def = BLOCK_MAP[b.type];
      expect(def, b.type).toBeDefined();
      const keys = def.fields.map((f) => f.key);
      for (const k of Object.keys(b.data)) expect(keys, `${b.type}.${k}`).toContain(k);
      for (const f of def.fields) if (f.kind === "list") expect((b.data[f.key] ?? []).length).toBeLessThanOrEqual(60);
    }
  });

  it("has unique ids, fresh on every call", () => {
    const a = ids(doc);
    expect(new Set(a).size).toBe(a.length);
    const b = ids(templateDoc(id, "Sample Co"));
    expect(a.filter((x) => b.includes(x))).toEqual([]);
  });

  it("fills both languages in every text", () => {
    for (const [path, v] of texts(doc)) {
      expect(v.en.trim(), `${path} en`).not.toBe("");
      expect(v.zh.trim(), `${path} zh`).not.toBe("");
    }
  });

  it("uses the site name and the picker's theme", () => {
    expect(doc.name).toEqual({ en: "Sample Co", zh: "Sample Co" });
    const meta = TEMPLATE_META.find((t) => t.id === id)!;
    expect(doc.theme).toEqual({ ...meta.theme, dark: false });
    expect(doc.demo).toBe(false);
  });

  it("turns the chat assistant on with two notes", () => {
    expect(doc.chat!.enabled).toBe(true);
    expect(doc.chat!.notes).toHaveLength(2);
    for (const n of doc.chat!.notes) expect(n.body).toMatch(/\[[^\]]+\]/);
  });

  it("is flagged by the publish check until the [brackets] are filled", () => {
    const issues = checkSite(doc);
    expect(issues.some((i) => i.key.startsWith("bracket-"))).toBe(true);
    expect(issues.some((i) => i.key === "lang")).toBe(false);
    expect(issues.some((i) => i.key === "reach")).toBe(false);
    // Every price the owner has to set is flagged too.
    const priced = doc.blocks.filter((b) => b.type === "services");
    for (const b of priced) expect(issues.map((i) => i.key)).toContain(`bracket-${b.id}`);
  });

  it("has no real-looking phone numbers, emails or images", () => {
    const s = JSON.stringify(doc);
    expect(s).not.toMatch(/\b[689]\d{3}\s?\d{4}\b/);
    expect(s).not.toMatch(/@[\w-]+\.\w/);
    expect(s).not.toMatch(/https?:\/\//);
    expect(doc.whatsapp).toBe("");
  });
});

it("freelancer is a personal site; the rest are businesses", () => {
  for (const id of TEMPLATE_IDS) expect(templateDoc(id, "A").kind === "personal").toBe(id === "freelancer");
});
