import { describe, expect, it } from "vitest";
import { applyInline, cleanInline, fitInsert, inlineField, inlineMax } from "../components/builder/InlineText";

describe("inline text editing helpers", () => {
  it("only allows top-level text and long fields", () => {
    expect(inlineField("hero", "title")).toBe("text");
    expect(inlineField("hero", "subtitle")).toBe("long");
    expect(inlineField("about", "body")).toBe("long");
    expect(inlineField("hero", "image")).toBeNull();
    expect(inlineField("services", "items")).toBeNull();
    expect(inlineField("services", "name")).toBeNull();
    expect(inlineField("hero", "nope")).toBeNull();
  });

  it("uses the panel's length limits", () => {
    expect(inlineMax("text")).toBe(500);
    expect(inlineMax("long")).toBe(6000);
    expect(cleanInline("x".repeat(700), "text")).toHaveLength(500);
    expect(cleanInline("x".repeat(7000), "long")).toHaveLength(6000);
  });

  it("keeps text plain: no line breaks in single-line fields, normalised breaks and spaces", () => {
    expect(cleanInline("a\r\nb\n\nc", "text")).toBe("a b c");
    expect(cleanInline("a\r\nb\rc", "long")).toBe("a\nb\nc");
    expect(cleanInline("a b​", "long")).toBe("a b");
    expect(cleanInline("<b>hi</b>", "text")).toBe("<b>hi</b>");
  });

  it("truncates an insert to the room left", () => {
    expect(fitInsert(495, 0, "abcdefgh", 500)).toBe("abcde");
    expect(fitInsert(500, 3, "abcdef", 500)).toBe("abc");
    expect(fitInsert(500, 0, "a", 500)).toBe("");
  });

  it("writes only the edited language and keeps identity when unchanged", () => {
    const data = { title: { en: "Hi", zh: "你好" }, other: 1 };
    expect(applyInline(data, "title", "en", "Hi")).toBe(data);
    const next = applyInline(data, "title", "zh", "您好");
    expect(next).toEqual({ title: { en: "Hi", zh: "您好" }, other: 1 });
    expect(data.title.zh).toBe("你好");
    expect(applyInline({ title: "old" } as Record<string, unknown>, "title", "en", "new")).toEqual({ title: { en: "new", zh: "old" } });
  });
});
