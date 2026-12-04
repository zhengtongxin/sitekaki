import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jsonLdScript, platformOrigin, siteJsonLd, siteUrl } from "../lib/siteUrl";
import type { SiteDoc } from "../lib/types";

const doc = (over: Partial<SiteDoc> = {}, hero: Record<string, unknown> = {}): SiteDoc => ({
  name: { en: "Kopi Shop", zh: "咖啡店" },
  theme: { primary: "#112233", dark: false },
  whatsapp: "65 9123-4567",
  demo: false,
  blocks: [{ id: "h", type: "hero", data: { subtitle: { en: "Best kopi", zh: "最好的咖啡" }, ...hero } }],
  ...over,
});

beforeEach(() => {
  for (const k of ["ROOT_DOMAIN", "NEXT_PUBLIC_ROOT_DOMAIN", "VERCEL_PROJECT_PRODUCTION_URL", "PORT"]) vi.stubEnv(k, "");
});
afterEach(() => vi.unstubAllEnvs());

describe("siteUrl / platformOrigin", () => {
  it("uses subdomains when a root domain is set", () => {
    vi.stubEnv("ROOT_DOMAIN", "SiteKaki.com");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "sitekaki.vercel.app");
    expect(siteUrl("tembusu")).toBe("https://tembusu.sitekaki.com/");
    expect(platformOrigin()).toBe("https://sitekaki.com");
  });
  it("falls back to NEXT_PUBLIC_ROOT_DOMAIN", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "example.sg");
    expect(siteUrl("a")).toBe("https://a.example.sg/");
  });
  it("uses the Vercel production host with /s/<slug> when no root domain is set", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "sitekaki.vercel.app");
    expect(siteUrl("tembusu")).toBe("https://sitekaki.vercel.app/s/tembusu");
    expect(platformOrigin()).toBe("https://sitekaki.vercel.app");
  });
  it("falls back to the local dev server", () => {
    expect(siteUrl("tembusu")).toBe("http://localhost:3000/s/tembusu");
    vi.stubEnv("PORT", "4000");
    expect(platformOrigin()).toBe("http://localhost:4000");
  });
  it("treats ROOT_DOMAIN=localhost as the local dev server", () => {
    vi.stubEnv("ROOT_DOMAIN", "localhost");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "sitekaki.vercel.app");
    expect(siteUrl("a")).toBe("http://localhost:3000/s/a");
  });
  it("adds ?lang=zh for Chinese", () => {
    vi.stubEnv("ROOT_DOMAIN", "sitekaki.com");
    expect(siteUrl("a", "zh")).toBe("https://a.sitekaki.com/?lang=zh");
    expect(siteUrl("a", "en")).toBe("https://a.sitekaki.com/");
  });
});

describe("siteJsonLd", () => {
  it("describes a business with phone and https image", () => {
    vi.stubEnv("ROOT_DOMAIN", "sitekaki.com");
    expect(siteJsonLd(doc({}, { image: "https://img.test/a.jpg" }), "kopi", "en")).toEqual({
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      name: "Kopi Shop",
      url: "https://kopi.sitekaki.com/",
      description: "Best kopi",
      image: "https://img.test/a.jpg",
      telephone: "+6591234567",
    });
  });
  it("uses Person for personal sites and drops non-https images", () => {
    const ld = siteJsonLd(doc({ kind: "personal", whatsapp: "" }, { photo: "http://img.test/me.jpg" }), "me", "zh");
    expect(ld?.["@type"]).toBe("Person");
    expect(ld?.name).toBe("咖啡店");
    expect(ld).not.toHaveProperty("image");
    expect(ld).not.toHaveProperty("telephone");
  });
  it("is omitted for demo sites", () => {
    expect(siteJsonLd(doc({ demo: true }), "demo", "en")).toBeNull();
  });
  it("escapes </script> in serialised output", () => {
    const ld = siteJsonLd(doc({ name: { en: "Evil</script><script>alert(1)</script>", zh: "" } }), "x", "en");
    const out = jsonLdScript(ld);
    expect(out).not.toContain("<");
    expect(JSON.parse(out).name).toBe("Evil</script><script>alert(1)</script>");
  });
});
