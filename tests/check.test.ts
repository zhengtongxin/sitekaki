import { describe, expect, it } from "vitest";
import { checkSite } from "../lib/check";
import { BLOCK_MAP } from "../lib/blocks";
import { SiteDoc } from "../lib/types";

const base = (blocks: SiteDoc["blocks"], whatsapp = "6591234567"): SiteDoc =>
  ({ name: { en: "S", zh: "S" }, theme: { primary: "#112233", dark: false }, whatsapp, demo: false, kind: "business", blocks } as unknown as SiteDoc);

describe("checkSite", () => {
  it("flags untouched sample text as must", () => {
    const issues = checkSite(base([{ id: "h1", type: "hero", data: BLOCK_MAP.hero.create() }]));
    const i = issues.find((x) => x.key === "sample-h1");
    expect(i?.level).toBe("must");
    expect(i?.blockId).toBe("h1");
  });

  it("flags [bracket] text", () => {
    const data = { title: { en: "Call [your number]", zh: "x" } };
    const issues = checkSite(base([{ id: "h2", type: "hero", data }]));
    expect(issues.find((x) => x.key === "bracket-h2")?.level).toBe("must");
  });

  it("puts reach first when no whatsapp and no contact block", () => {
    const issues = checkSite(base([{ id: "h3", type: "hero", data: { title: { en: "A", zh: "甲" } } }], ""));
    expect(issues[0].key).toBe("reach");
    expect(issues[0].level).toBe("must");
  });

  it("flags one-language text with lang", () => {
    const issues = checkSite(base([{ id: "h4", type: "hero", data: { title: { en: "Only English", zh: "" } } }]));
    expect(issues.find((x) => x.key === "lang")?.level).toBe("should");
  });

  it("flags services items with no price", () => {
    const data = { title: { en: "T", zh: "题" }, items: [{ id: "i", name: { en: "Cut", zh: "剪" }, desc: { en: "d", zh: "述" }, price: "" }] };
    const issues = checkSite(base([{ id: "s1", type: "services", data }]));
    expect(issues.find((x) => x.key === "price-s1")?.level).toBe("should");
  });
});
