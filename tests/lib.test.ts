import { describe, expect, it } from "vitest";
import { allow, clientIp, sameOrigin } from "../lib/rateLimit";
import { sanitizeData } from "../lib/sanitize";
import { parseDoc, safeUrl, linkUrl, safeEmail } from "../lib/validate";
import { RESERVED_SLUGS, SLUG_RE } from "../lib/types";
import { BLOCK_MAP } from "../lib/blocks";

const req = (headers: Record<string, string>) => new Request("https://x.test/api", { method: "POST", headers });
const goodDoc = () => ({
  name: { en: "Shop", zh: "店" },
  theme: { primary: "#112233", dark: false },
  blocks: [{ id: "a1", type: "hero", data: { title: { en: "Hi", zh: "你好" } } }],
});

describe("rateLimit", () => {
  it("allows up to the limit per minute, then refuses", () => {
    const k = "t:" + Math.random();
    expect([1, 2, 3, 4].map(() => allow(k, 3, 1000))).toEqual([true, true, true, false]);
  });
  it("starts a fresh window after a minute", () => {
    const k = "t:" + Math.random();
    allow(k, 1, 0);
    expect(allow(k, 1, 0)).toBe(false);
    expect(allow(k, 1, 61_000)).toBe(true);
  });
});

describe("clientIp", () => {
  it("prefers platform headers", () => {
    expect(clientIp(req({ "x-vercel-forwarded-for": "1.1.1.1", "x-forwarded-for": "9.9.9.9, 2.2.2.2" }))).toBe("1.1.1.1");
    expect(clientIp(req({ "x-real-ip": "3.3.3.3" }))).toBe("3.3.3.3");
  });
  it("ignores a spoofed first x-forwarded-for entry", () => {
    expect(clientIp(req({ "x-forwarded-for": "6.6.6.6, 4.4.4.4" }))).toBe("4.4.4.4");
  });
  it("falls back to unknown", () => expect(clientIp(req({}))).toBe("unknown"));
});

describe("sameOrigin", () => {
  it("accepts the same host", () => expect(sameOrigin(req({ origin: "https://a.test", host: "a.test" }))).toBe(true));
  it("refuses other hosts, missing and malformed origins", () => {
    expect(sameOrigin(req({ origin: "https://evil.test", host: "a.test" }))).toBe(false);
    expect(sameOrigin(req({ host: "a.test" }))).toBe(false);
    expect(sameOrigin(req({ origin: "null", host: "a.test" }))).toBe(false);
  });
  it("refuses cross-site fetch metadata", () =>
    expect(sameOrigin(req({ origin: "https://a.test", host: "a.test", "sec-fetch-site": "cross-site" }))).toBe(false));
});

describe("sanitizeData", () => {
  const fields = BLOCK_MAP.hero.fields;
  it("drops unknown keys and clamps lengths", () => {
    const out = sanitizeData(fields, { title: { en: "x".repeat(900), zh: "y" }, evil: "<script>" });
    expect(out.evil).toBeUndefined();
    expect(out.title.en).toHaveLength(500);
  });
  it("tolerates non-object input", () => expect(sanitizeData(fields, null)).toEqual({}));
});

describe("parseDoc", () => {
  it("accepts a well-formed document", () => expect(parseDoc(goodDoc())?.blocks).toHaveLength(1));
  it("rejects bad colour, unknown block type and bad ids", () => {
    expect(parseDoc({ ...goodDoc(), theme: { primary: "red" } })).toBeNull();
    expect(parseDoc({ ...goodDoc(), blocks: [{ id: "a", type: "nope", data: {} }] })).toBeNull();
    expect(parseDoc({ ...goodDoc(), blocks: [{ id: "a b!", type: "hero", data: {} }] })).toBeNull();
  });
  it("is idempotent, so publishing can re-run it on a stored draft", () => {
    const once = parseDoc(goodDoc());
    expect(parseDoc(once)).toEqual(once);
  });
});

describe("url helpers", () => {
  it("safeUrl allows http(s) and local paths only", () => {
    expect(safeUrl("https://a.test/x.png")).toBe("https://a.test/x.png");
    expect(safeUrl("/demo/a.svg")).toBe("/demo/a.svg");
    for (const bad of ["javascript:alert(1)", "//evil.test/a", 'https://a.test/");x', "data:text/html,x"]) expect(safeUrl(bad)).toBe("");
  });
  it("linkUrl blocks javascript: and quotes", () => {
    expect(linkUrl("javascript:alert(1)")).toBe("");
    expect(linkUrl("example.com")).toBe("https://example.com");
  });
  it("safeEmail", () => {
    expect(safeEmail("a@b.co")).toBe("a@b.co");
    expect(safeEmail("a@b.co?x=1")).toBe("");
  });
});

describe("slugs", () => {
  it("reserves platform names", () => {
    for (const s of ["www", "api", "admin"]) expect(RESERVED_SLUGS).toContain(s);
  });
  it("matches only safe subdomain labels", () => {
    expect(SLUG_RE.test("tembusu")).toBe(true);
    for (const bad of ["a", "-ab", "ab-", "A_b", "a.b", "x".repeat(40)]) expect(SLUG_RE.test(bad)).toBe(false);
  });
});
