import { describe, expect, it } from "vitest";
import { BLOCK_MAP } from "../lib/blocks";
import { checkSite } from "../lib/check";
import { siteChunks } from "../lib/knowledge";
import { resolveCard } from "../lib/ogCard";
import { siteHealth } from "../lib/siteHealth";
import { Block, SiteDoc } from "../lib/types";
import { parseDoc } from "../lib/validate";
import { hiddenCount, visibleDoc } from "../lib/visible";
import { cloneBlock, toggleHidden } from "../components/builder/docOps";

const l = (en: string, zh = en) => ({ en, zh });
const doc = (blocks: Block[], whatsapp = ""): SiteDoc => ({ name: l("Tembusu"), theme: { primary: "#112233", dark: false }, whatsapp, demo: false, blocks });
const hero = (extra: Partial<Block> = {}): Block => ({ id: "h", type: "hero", data: { title: l("Real title"), subtitle: l("Secret seasonal subtitle"), cta: l("") }, ...extra });
const about = (extra: Partial<Block> = {}): Block => ({ id: "a", type: "about", data: { title: l("About"), body: l("We bake sourdough daily.") }, ...extra });
const contact = (extra: Partial<Block> = {}): Block => ({ id: "c", type: "contact", data: BLOCK_MAP.contact.create(), ...extra });

describe("parseDoc hidden flag", () => {
  it("keeps hidden only when strictly true and round-trips", () => {
    const raw = { ...doc([hero({ hidden: true }), about({ hidden: false as unknown as true }), contact({ hidden: "yes" as unknown as true })]) };
    const once = parseDoc(raw)!;
    expect(once.blocks[0].hidden).toBe(true);
    expect("hidden" in once.blocks[1]).toBe(false);
    expect("hidden" in once.blocks[2]).toBe(false);
    expect(parseDoc(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });
  it("leaves documents without the flag unchanged", () => {
    const out = parseDoc(doc([about()]))!;
    expect(Object.keys(out.blocks[0]).sort()).toEqual(["data", "id", "type"]);
  });
});

describe("visibleDoc", () => {
  it("returns the same object when nothing is hidden", () => {
    const d = doc([hero(), about()]);
    expect(visibleDoc(d)).toBe(d);
    expect(hiddenCount(d)).toBe(0);
  });
  it("drops hidden sections without changing the input", () => {
    const d = doc([hero({ hidden: true }), about()]);
    const v = visibleDoc(d);
    expect(v.blocks.map((b) => b.id)).toEqual(["a"]);
    expect(d.blocks).toHaveLength(2);
    expect(hiddenCount(d)).toBe(1);
  });
  it("blanks links that point at a hidden section, keeps others", () => {
    const ann: Block = { id: "n", type: "announce", data: { text: l("Sale"), linkText: l("See"), linkUrl: "/s/x#b-o" } };
    const ok: Block = { id: "m", type: "announce", data: { text: l("Hi"), linkText: l("Go"), linkUrl: "https://x.com/#b-a" } };
    const offer: Block = { id: "o", type: "offer", data: { title: l("Deal") }, hidden: true };
    const v = visibleDoc(doc([ann, ok, offer, about()]));
    expect(v.blocks.find((b) => b.id === "n")!.data.linkUrl).toBe("");
    expect(v.blocks.find((b) => b.id === "m")!.data.linkUrl).toBe("https://x.com/#b-a");
  });
});

describe("knowledge excludes hidden sections", () => {
  it("does not send hidden content to the assistant", () => {
    const text = siteChunks(doc([hero({ hidden: true }), about()])).map((c) => c.text).join("\n");
    expect(text).not.toContain("Secret seasonal");
    expect(text).toContain("sourdough");
  });
});

describe("checkSite with hidden sections", () => {
  it("ignores hidden sections' problems and notes how many are hidden", () => {
    const sample: Block = { id: "s", type: "hero", data: BLOCK_MAP.hero.create(), hidden: true };
    const issues = checkSite(doc([sample, about(), contact()]));
    expect(issues.some((i) => i.blockId === "s")).toBe(false);
    const note = issues.find((i) => i.key === "hidden");
    expect(note?.level).toBe("should");
    expect(note?.text.en).toBe("1 section is hidden from visitors");
  });
  it("fires the contact rule when the only contact section is hidden", () => {
    expect(checkSite(doc([about(), contact()])).some((i) => i.key === "reach")).toBe(false);
    expect(checkSite(doc([about(), contact({ hidden: true })])).find((i) => i.key === "reach")?.level).toBe("must");
  });
  it("flags a page with every section hidden as must fix", () => {
    const issues = checkSite(doc([hero({ hidden: true }), about({ hidden: true })], "6591234567"));
    expect(issues[0].key).toBe("allhidden");
    expect(issues[0].level).toBe("must");
    expect(issues.some((i) => i.key === "hidden")).toBe(false);
  });
  it("adds nothing when no section is hidden", () => {
    expect(checkSite(doc([about(), contact()])).some((i) => i.key === "hidden" || i.key === "allhidden")).toBe(false);
  });
  it("readiness checklist counts only visible sections", () => {
    const sample: Block = { id: "s", type: "hero", data: BLOCK_MAP.hero.create(), hidden: true };
    const h = siteHealth({ draft: doc([sample, about(), contact()]), published: null });
    expect(h.items.find((i) => i.key === "sample")?.done).toBe(true);
  });
});

describe("share card", () => {
  it("does not use a hidden hero's subtitle", () => {
    const card = resolveCard(doc([hero({ hidden: true }), about()]), "en", "https://x.example.com");
    expect(card.subtitle).toBe("We bake sourdough daily.");
  });
});

describe("editor helpers", () => {
  it("toggles hidden on and off without leaving hidden:false", () => {
    const on = toggleHidden([about()], "a");
    expect(on[0].hidden).toBe(true);
    const off = toggleHidden(on, "a");
    expect("hidden" in off[0]).toBe(false);
  });
  it("a copy of a hidden section stays hidden", () => {
    expect(cloneBlock(about({ hidden: true })).hidden).toBe(true);
  });
});
