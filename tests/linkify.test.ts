import { describe, it, expect } from "vitest";
import { linkify } from "../lib/linkify";

describe("linkify", () => {
  it("links a URL and trims trailing punctuation", () => {
    expect(linkify("See https://example.com/a?b=1).")).toEqual([
      { text: "See " },
      { text: "https://example.com/a?b=1", href: "https://example.com/a?b=1" },
      { text: ")." },
    ]);
  });
  it("links an email as mailto", () => {
    expect(linkify("Mail hi@example.com!")).toEqual([
      { text: "Mail " },
      { text: "hi@example.com", href: "mailto:hi@example.com" },
      { text: "!" },
    ]);
  });
  it("gives javascript: text no href", () => {
    const parts = linkify("click javascript:alert(1) now");
    expect(parts.every((p) => !p.href)).toBe(true);
    expect(parts.map((p) => p.text).join("")).toBe("click javascript:alert(1) now");
  });
  it("strips bold and heading markers", () => {
    expect(linkify("# Hours\n**Open** daily")).toEqual([{ text: "Hours\nOpen daily" }]);
  });
  it("leaves plain text unchanged", () => {
    expect(linkify("Hello there, friend.")).toEqual([{ text: "Hello there, friend." }]);
  });
  it("keeps <script> as text", () => {
    const parts = linkify("<script>alert(1)</script> http://x.com<b>");
    expect(parts.every((p) => !p.href)).toBe(true);
    expect(parts.map((p) => p.text).join("")).toBe("<script>alert(1)</script> http://x.com<b>");
  });
});
