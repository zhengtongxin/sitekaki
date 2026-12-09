import { describe, expect, it } from "vitest";
import { redact, tokens, siteChunks, selectChunks, Chunk } from "../lib/knowledge";
import { SiteDoc } from "../lib/types";

describe("redact", () => {
  it("masks email, NRIC and 8-digit phone", () => {
    expect(redact("mail a.b@x.com")).toBe("mail [email]");
    expect(redact("id S1234567A ok")).toBe("id [id] ok");
    expect(redact("call 91234567 now")).toBe("call [phone] now");
  });
  it("leaves prices alone", () => {
    expect(redact("It costs $25")).toBe("It costs $25");
  });
});

describe("tokens", () => {
  it("makes Chinese bigrams", () => {
    expect(tokens("营业时间")).toEqual(["营业", "业时", "时间"]);
  });
  it("drops stopwords", () => {
    const t = tokens("what is the price");
    expect(t).toContain("price");
    expect(t).not.toContain("what");
    expect(t).not.toContain("the");
  });
});

const doc = (): SiteDoc => ({
  name: { en: "Shop", zh: "店" },
  theme: { primary: "#112233", dark: false } as SiteDoc["theme"],
  whatsapp: "6591234567",
  demo: false,
  blocks: [
    { id: "h", type: "hero", data: { title: { en: "Welcome", zh: "欢迎" } } },
    { id: "r", type: "reviews", data: { items: [{ id: "x", quote: { en: "Great", zh: "好" }, author: { en: "Bob", zh: "鲍" } }] } },
    { id: "g", type: "gallery", data: { items: [] } },
  ],
  chat: { notes: [{ title: "Parking", body: "Free after 6pm" }] },
} as unknown as SiteDoc);

describe("siteChunks", () => {
  it("skips reviews and gallery, includes notes", () => {
    const c = siteChunks(doc());
    const titles = c.map((x) => x.title);
    expect(titles[0]).toBe("Business");
    expect(titles).toContain("Parking");
    expect(c.some((x) => x.text.includes("Great"))).toBe(false);
    expect(c.some((x) => x.text.includes("Welcome"))).toBe(true);
    expect(c[0].text).toContain("+6591234567");
  });
});

describe("siteChunks: URLs never enter the knowledge", () => {
  const T = (en: string) => ({ en, zh: en });
  const d = (): SiteDoc =>
    ({
      ...doc(),
      blocks: [
        { id: "t", type: "trust", data: { items: [{ id: "a", name: T("Licensed"), detail: T(""), logo: "https://cdn.test/logo-secret.png" }] } },
        { id: "p", type: "payment", data: { payee: "Tembusu", paynow: "91234567", qr: "https://cdn.test/qr-secret.png" } },
        { id: "j", type: "projects", data: { items: [{ id: "b", name: T("Site"), desc: T("Built it"), url: "https://example.test/link-secret", image: "https://cdn.test/img-secret.jpg" }] } },
      ],
    }) as unknown as SiteDoc;
  it("skips image and link fields by format, whatever their label says", () => {
    const text = siteChunks(d()).map((c) => c.text).join("\n");
    expect(text).toContain("Licensed");
    expect(text).toContain("Tembusu");
    expect(text).not.toMatch(/secret|https?:/);
  });
  it("does not rely on the label wording", async () => {
    const { BLOCK_MAP } = await import("../lib/blocks");
    const fields = [...BLOCK_MAP.trust.fields, ...BLOCK_MAP.payment.fields, ...BLOCK_MAP.projects.fields];
    const urlFields = fields.flatMap((f) => (f.kind === "list" ? f.fields ?? [] : [f])).filter((f) => f.format);
    expect(urlFields.length).toBeGreaterThan(2);
    // At least one image field has a label with none of the old regex's words.
    expect(urlFields.some((f) => f.format === "image" && !/link|photo|image/i.test(f.label.en))).toBe(true);
  });
});

describe("selectChunks", () => {
  const mk = (title: string, text: string): Chunk => ({ title, text });
  it("returns everything under budget", () => {
    const cs = [mk("a", "x"), mk("b", "y")];
    expect(selectChunks("q", cs)).toBe(cs);
  });
  it("keeps chunk 0 and the matching chunk, in original order, over budget", () => {
    const filler = "z".repeat(60);
    const cs = [mk("Info", filler), mk("Hours", "open daily " + filler), mk("Parking", "free parking lot " + filler), mk("Other", filler)];
    const out = selectChunks("where is parking", cs, 200);
    expect(out[0]).toBe(cs[0]);
    expect(out).toContain(cs[2]);
    expect(out.indexOf(cs[0])).toBeLessThan(out.indexOf(cs[2]));
    expect(out.length).toBeLessThan(cs.length);
  });
});
