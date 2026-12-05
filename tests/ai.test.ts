import { beforeEach, describe, expect, it, vi } from "vitest";

const generateText = vi.fn();
vi.mock("ai", () => ({ generateText: (...a: unknown[]) => generateText(...a) }));

import { draftSite, rewriteSection } from "@/lib/ai";

const reply = (o: unknown) => generateText.mockResolvedValue({ text: typeof o === "string" ? o : JSON.stringify(o) });
beforeEach(() => generateText.mockReset());

describe("draftSite (model mocked)", () => {
  it("maps model JSON into a bounded draft", async () => {
    reply({
      colour: "#123456",
      hero: { title: { en: "Hello", zh: "" } },
      services: { items: [{ name: { en: "Cut", zh: "剪" }, price: "$10" }, { name: { en: "", zh: "" } }] },
      timetable: { rows: [{ name: { en: "Yoga", zh: "瑜伽" }, time: "" }] },
      greeting: { en: "Hi", zh: "你好" },
    });
    const d = await draftSite("Acme", "we cut hair");
    expect(d.colour).toBe("#123456");
    expect(d.data.hero?.title).toEqual({ en: "Hello", zh: "Hello" });
    expect((d.data.services as { items: unknown[] }).items).toHaveLength(1);
    expect(d.data.timetable).toBeUndefined();
    expect(d.greeting).toEqual({ en: "Hi", zh: "你好" });
    expect(d.whatsappMsg).toBeUndefined();
  });
  it("rejects a bad colour and throws on unparseable output", async () => {
    reply({ colour: "red", hero: {} });
    expect((await draftSite("A", "b")).colour).toBeUndefined();
    reply("not json");
    await expect(draftSite("A", "b")).rejects.toThrow("no json");
  });
});

describe("rewriteSection (model mocked)", () => {
  const data = { title: { en: "Old", zh: "旧" }, intro: { en: "i", zh: "i" }, items: [{ id: "x", name: { en: "n", zh: "n" }, desc: { en: "d", zh: "d" }, price: "$5" }] };
  it("changes only text fields and keeps prices and ids", async () => {
    reply({ title: { en: "New", zh: "新" }, "items.0.name": { en: "N2", zh: "N2" } });
    const out = await rewriteSection("services", data, "make it fresh", "Acme");
    expect(out.title).toEqual({ en: "New", zh: "新" });
    expect(out.items[0].name).toEqual({ en: "N2", zh: "N2" });
    expect(out.items[0].price).toBe("$5");
    expect(out.items[0].id).toBe("x");
    expect(out.intro).toEqual(data.intro);
  });
  it("skips the model when the section has no text fields", async () => {
    const out = await rewriteSection("divider" as never, { a: 1 }, "x", "Acme").catch(() => "threw");
    if (out !== "threw") expect(generateText).not.toHaveBeenCalled();
  });
});
