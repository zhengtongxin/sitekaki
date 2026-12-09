import { describe, expect, it } from "vitest";
import { contactCounts, contactKey, filterLeads, hasActiveFilters, matchesText, NO_FILTERS, sortByDate, type FilterableLead } from "@/lib/leadFilter";

const NOW = Date.parse("2026-12-09T00:00:00Z");
const ago = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
const lead = (id: string, o: Partial<FilterableLead> = {}): FilterableLead => ({ id, name: "N" + id, contact: "x@example.com", message: "hello", lang: "en", createdAt: ago(1), ...o });

describe("matchesText", () => {
  it("is case-insensitive and trims", () => {
    expect(matchesText("  HELLO ", "say hello")).toBe(true);
    expect(matchesText("zzz", "say hello")).toBe(false);
  });
  it("matches Chinese substrings", () => {
    expect(matchesText("订位", "我想订位六个人")).toBe(true);
    expect(matchesText("订房", "我想订位六个人")).toBe(false);
  });
  it("empty query matches all", () => expect(matchesText("   ", "a")).toBe(true));
  it("finds phones ignoring spacing", () => {
    expect(matchesText("8123 4567", "+65 8123-4567")).toBe(true);
    expect(matchesText("99999999", "+65 8123-4567")).toBe(false);
  });
});

describe("contactKey", () => {
  it("lower-cases emails", () => expect(contactKey(" Lisa@Example.SG ")).toBe("lisa@example.sg"));
  it("reduces phones to digits", () => expect(contactKey("+65 8123-4567")).toBe("6581234567"));
  it("keeps other text lower-cased", () => expect(contactKey("Instagram  @Ahmad")).toBe("instagram @ahmad"));
  it("empty stays empty", () => expect(contactKey("  ")).toBe(""));
});

describe("contactCounts", () => {
  it("groups the same contact written differently", () => {
    const m = contactCounts([lead("1", { contact: "A@x.com" }), lead("2", { contact: "a@x.com " }), lead("3", { contact: "b@x.com" })]);
    expect(m.get("a@x.com")).toBe(2);
    expect(m.get("b@x.com")).toBe(1);
  });
});

describe("filterLeads", () => {
  const rows = [
    lead("1", { message: "[Chat] cake?", createdAt: ago(1) }),
    lead("2", { message: "【聊天】你好", lang: "zh", createdAt: ago(10) }),
    lead("3", { message: "form text", lang: "zh", createdAt: ago(40), contact: "91234567" }),
  ];
  const ids = (f: Partial<typeof NO_FILTERS>) => filterLeads(rows, { ...NO_FILTERS, ...f }, NOW).map((x) => x.id);
  it("no filters returns all", () => expect(ids({})).toEqual(["1", "2", "3"]));
  it("source", () => {
    expect(ids({ source: "chat" })).toEqual(["1", "2"]);
    expect(ids({ source: "form" })).toEqual(["3"]);
  });
  it("language", () => expect(ids({ lang: "zh" })).toEqual(["2", "3"]));
  it("time ranges", () => {
    expect(ids({ range: "7d" })).toEqual(["1"]);
    expect(ids({ range: "30d" })).toEqual(["1", "2"]);
  });
  it("contact key", () => expect(ids({ contact: "91234567" })).toEqual(["3"]));
  it("combines with query", () => expect(ids({ query: "你好", source: "chat" })).toEqual(["2"]));
  it("reports active filters", () => {
    expect(hasActiveFilters(NO_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...NO_FILTERS, query: " " })).toBe(false);
    expect(hasActiveFilters({ ...NO_FILTERS, range: "7d" })).toBe(true);
  });
});

describe("sortByDate", () => {
  const rows = [{ createdAt: ago(5), id: "a" }, { createdAt: ago(1), id: "b" }, { createdAt: ago(3), id: "c" }];
  it("newest first", () => expect(sortByDate(rows, "newest").map((x) => x.id)).toEqual(["b", "c", "a"]));
  it("oldest first", () => expect(sortByDate(rows, "oldest").map((x) => x.id)).toEqual(["a", "c", "b"]));
});
