import { describe, expect, it } from "vitest";
import { siteHealth } from "../lib/siteHealth";
import { blankDoc, demoDoc, personalDemoDoc, starterDoc } from "../lib/seed";
import { createBlock } from "../lib/blocks";
import { Site, SiteDoc } from "../lib/types";

const site = (draft: SiteDoc, published: SiteDoc | null = null): Pick<Site, "draft" | "published"> => ({ draft, published });
const state = (h: ReturnType<typeof siteHealth>) => Object.fromEntries(h.items.map((i) => [i.key, i.done]));

/** a small site with real wording, a contact block and nothing left to do */
const finished = (): SiteDoc => {
  const hero = createBlock("hero");
  hero.data = { ...hero.data, title: { en: "Sunrise Bakery", zh: "日出面包店" }, subtitle: { en: "Fresh daily", zh: "每日新鲜" }, eyebrow: { en: "", zh: "" } };
  return { ...blankDoc("Sunrise"), whatsapp: "6591234567", blocks: [hero] };
};

describe("siteHealth", () => {
  it("blank unpublished site has contact and publish to do, at most 5 items", () => {
    const h = siteHealth(site(blankDoc("New")));
    expect(h.total).toBeLessThanOrEqual(5);
    expect(state(h)).toMatchObject({ reach: false, sample: true, lang: true, details: true, publish: false });
    expect(h.done).toBe(3);
    expect(h.ready).toBe(false);
  });

  it("untouched starter site shows sample text and chat notes as not done", () => {
    const h = siteHealth(site(starterDoc("Cafe")));
    expect(state(h)).toMatchObject({ sample: false, notes: false, publish: false });
    expect(h.items.find((i) => i.key === "details")).toBeUndefined();
    expect(h.total).toBe(5);
  });

  it("demo site is fine on text and translations", () => {
    const d = demoDoc();
    const h = siteHealth(site({ ...d, whatsapp: "6590000000" }, d));
    expect(state(h).reach).toBe(true);
    expect(state(h).lang).toBe(true);
  });

  it("personal demo without whatsapp still counts a contact block", () => {
    const p = personalDemoDoc();
    expect(state(siteHealth(site(p, p))).reach).toBe(true);
  });

  it("a finished, published site is ready", () => {
    const d = finished();
    const h = siteHealth(site(d, d));
    expect(h.ready).toBe(true);
    expect(h.done).toBe(h.total);
  });

  it("published with unpublished changes reports the publish item as not done", () => {
    const d = finished();
    const edited = { ...d, name: { en: "Sunrise 2", zh: "日出 2" } };
    const h = siteHealth(site(edited, d));
    const p = h.items.find((i) => i.key === "publish")!;
    expect(p.done).toBe(false);
    expect(p.label.en).toBe("Latest changes published");
    expect(h.done).toBe(h.total - 1);
  });

  it("flags one-language text and brackets", () => {
    const d = finished();
    d.blocks[0].data.title = { en: "Hello", zh: "" };
    expect(state(siteHealth(site(d, d))).lang).toBe(false);
    d.blocks[0].data.title = { en: "Call [number]", zh: "电话" };
    expect(state(siteHealth(site(d, d))).sample).toBe(false);
  });

  it("chat notes item appears only when chat is enabled and is done with a note", () => {
    const d = finished();
    expect(siteHealth(site(d, d)).items.some((i) => i.key === "notes")).toBe(false);
    const chat = { enabled: true, greeting: { en: "Hi", zh: "你好" }, notes: [] as { id: string; title: string; body: string }[] };
    expect(state(siteHealth(site({ ...d, chat }, d))).notes).toBe(false);
    chat.notes.push({ id: "n", title: "Parking", body: "Free after 6pm" });
    expect(state(siteHealth(site({ ...d, chat }, { ...d, chat }))).notes).toBe(true);
  });

  it("empty lists and missing prices count as unfinished details", () => {
    const d = finished();
    const svc = createBlock("services");
    svc.data = { ...svc.data, items: [{ name: { en: "Cut", zh: "剪" }, desc: { en: "x", zh: "x" }, price: "" }] };
    d.blocks.push(svc);
    expect(state(siteHealth(site(d, d))).details).toBe(false);
  });
});
