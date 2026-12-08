import { describe, expect, it } from "vitest";
import { parseDoc } from "../lib/validate";
import { contrast, readableOn, textOnLight, themeAttrs, themeVars } from "../components/site/Blocks";

const doc = (theme: Record<string, unknown>) => ({
  name: { en: "Shop", zh: "店" },
  theme,
  blocks: [{ id: "a1", type: "hero", data: { title: { en: "Hi", zh: "你好" } } }],
});

describe("theme parsing", () => {
  it("keeps old documents exactly as they were", () => {
    const out = parseDoc(doc({ primary: "#112233", dark: true }))!;
    expect(out.theme).toEqual({ primary: "#112233", dark: true });
    expect(Object.keys(out.theme)).toEqual(["primary", "dark"]);
    expect(themeAttrs(out)).toEqual({});
  });
  it("keeps valid style values", () => {
    const out = parseDoc(doc({ primary: "#112233", dark: false, font: "serif", radius: "round", hero: "solid" }))!;
    expect(out.theme).toEqual({ primary: "#112233", dark: false, font: "serif", radius: "round", hero: "solid" });
    expect(themeAttrs(out)).toEqual({ "data-font": "serif", "data-radius": "round", "data-hero": "solid" });
  });
  it("drops junk values", () => {
    for (const junk of ["comic", "", 1, null, {}, ["serif"], "SERIF", "serif;}", "<x>"]) {
      const out = parseDoc(doc({ primary: "#112233", dark: false, font: junk, radius: junk, hero: junk, css: "body{}" }))!;
      expect(out.theme).toEqual({ primary: "#112233", dark: false });
    }
  });
  it("is idempotent", () => {
    const once = parseDoc(doc({ primary: "#abcdef", dark: 1, font: "rounded", radius: "bogus", hero: "plain" }))!;
    expect(parseDoc(once)).toEqual(once);
  });
});

describe("readable text on primary", () => {
  it("always reaches WCAG AA", () => {
    for (let i = 0; i < 4096; i++) {
      const hex = "#" + [i >> 8, (i >> 4) & 15, i & 15].map((n) => (n * 17).toString(16).padStart(2, "0")).join("");
      expect(contrast(hex, readableOn(hex))).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("keeps white on the dark brand colours used today", () => {
    for (const hex of ["#0f766e", "#2563eb", "#c2410c", "#4f46e5", "#112233"]) expect(readableOn(hex)).toBe("#ffffff");
  });
  it("uses dark text on light colours", () => {
    expect(readableOn("#facc15")).not.toBe("#ffffff");
    expect(readableOn("#ffffff")).toBe("#111418");
    expect(themeVars(parseDoc(doc({ primary: "#fde047", dark: false }))!)).toMatchObject({ "--s-on-primary": "#111418" });
  });
});

describe("primary as text on a light page", () => {
  it("leaves dark colours alone and darkens light ones to AA", () => {
    expect(textOnLight("#0f766e")).toBe("#0f766e");
    for (const hex of ["#fde047", "#ffffff", "#7dd3fc", "#a3e635"]) expect(contrast(textOnLight(hex), "#ffffff")).toBeGreaterThanOrEqual(4.5);
    // A colour that is already readable on the page, the tinted sections and the hero wash is left as it is.
    expect(themeVars(parseDoc(doc({ primary: "#0f766e", dark: false }))!)).not.toHaveProperty("--s-primary-text");
    // A mid blue reads on white but not quite on the hero wash, so it is nudged darker.
    const nudged = themeVars(parseDoc(doc({ primary: "#2563eb", dark: false }))!) as Record<string, string>;
    expect(contrast(nudged["--s-primary-text"] ?? "#2563eb", "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });
});

