import { describe, expect, it } from "vitest";
import { coveredText, firstLine, isLatinSafe, readableOn, resolveCard } from "@/lib/ogCard";
import { demoDoc, personalDemoDoc } from "@/lib/seed";

describe("isLatinSafe", () => {
  it("accepts Latin-1 and common punctuation", () => {
    expect(isLatinSafe("Café Crème – “quoted” … €5 ™")).toBe(true);
  });
  it("rejects CJK, emoji and other scripts", () => {
    expect(isLatinSafe("Tembusu 搏击")).toBe(false);
    expect(isLatinSafe("Hello 😀")).toBe(false);
    expect(isLatinSafe("Привет")).toBe(false);
  });
});

describe("coveredText", () => {
  it("uses the requested language when covered", () => {
    expect(coveredText({ en: "Hi", zh: "Hola" }, "zh")).toBe("Hola");
  });
  it("falls back to English when the requested text has CJK", () => {
    expect(coveredText({ en: "Hi", zh: "你好" }, "zh")).toBe("Hi");
  });
  it("falls back to English when the requested text is empty", () => {
    expect(coveredText({ en: "Hi", zh: "" }, "zh")).toBe("Hi");
  });
  it("is empty when neither is covered", () => {
    expect(coveredText({ en: "你好", zh: "你好" }, "en")).toBe("");
    expect(coveredText(undefined, "en")).toBe("");
  });
});

describe("firstLine", () => {
  it("takes the first non-empty line", () => {
    expect(firstLine("\n\nOne\n\nTwo")).toBe("One");
  });
  it("cuts long text at a word with an ellipsis", () => {
    const out = firstLine("word ".repeat(60), 50);
    expect(out.length).toBeLessThanOrEqual(50);
    expect(out.endsWith("…")).toBe(true);
  });
});

describe("readableOn", () => {
  it("picks white on dark and near-black on light colours", () => {
    expect(readableOn("#1d4ed8")).toBe("#ffffff");
    expect(readableOn("#facc15")).toBe("#111418");
  });
  it("falls back for invalid input", () => {
    expect(readableOn("red")).toBe("#ffffff");
  });
});

describe("resolveCard", () => {
  const url = "https://tembusu.example.com/?lang=zh";
  it("English demo gets name and subtitle on the primary colour", () => {
    const doc = demoDoc();
    const c = resolveCard(doc, "en", url);
    expect(c.kind).toBe("text");
    expect(c.name).toBe(doc.name.en);
    expect(c.subtitle.length).toBeGreaterThan(0);
    expect(c.bg).toBe(doc.theme.primary);
    expect(c.address).toBe("tembusu.example.com");
  });
  it("Chinese request falls back to the English text", () => {
    const doc = demoDoc();
    const c = resolveCard(doc, "zh", url);
    expect(c.kind).toBe("text");
    expect(c.name).toBe(doc.name.en);
  });
  it("uses the first line of the about text when the hero has no subtitle", () => {
    const doc = personalDemoDoc();
    const hero = doc.blocks.find((b) => b.type === "hero")!;
    hero.data.subtitle = { en: "", zh: "" };
    const c = resolveCard(doc, "en", url);
    expect(c.subtitle.startsWith("I grew up")).toBe(true);
    expect(c.subtitle).not.toContain("\n");
  });
  it("is neutral when the name has no covered text", () => {
    const doc = demoDoc();
    doc.name = { en: "搏击", zh: "搏击" };
    const c = resolveCard(doc, "en", url);
    expect(c.kind).toBe("neutral");
    expect(c.name).toBe("");
    expect(c.bg).toBe(doc.theme.primary);
  });
  it("dark theme uses a dark background and white text, keeping the accent", () => {
    const doc = demoDoc();
    doc.theme.dark = true;
    const c = resolveCard(doc, "en", url);
    expect(c.bg).toBe("#111418");
    expect(c.fg).toBe("#ffffff");
    expect(c.accent).toBe(doc.theme.primary);
  });
});
