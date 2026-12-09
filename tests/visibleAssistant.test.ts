import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("ai", () => ({ generateText: vi.fn() }));
import { generateText } from "ai";
import { answer } from "../lib/chat";
import { reviewSite } from "../lib/review";
import { BLOCK_MAP } from "../lib/blocks";
import { Block, SiteDoc } from "../lib/types";

const l = (en: string, zh = en) => ({ en, zh });
const base = (blocks: Block[], whatsapp = ""): SiteDoc => ({ name: l("Tembusu"), theme: { primary: "#112233", dark: false }, whatsapp, demo: false, blocks });
const about = (extra: Partial<Block> = {}): Block => ({ id: "a", type: "about", data: { title: l("About"), body: l("We bake sourdough daily.") }, ...extra });
const secret = (): Block => ({ id: "s", type: "about", hidden: true, data: { title: l("Secret"), body: l("Hidden seasonal promo ZEBRA99.") } });
const form = (extra: Partial<Block> = {}): Block => ({ id: "c", type: "contact", data: BLOCK_MAP.contact.create(), ...extra });

const generate = vi.mocked(generateText);
const sent = () => {
  const call = generate.mock.calls[0][0] as { instructions: string };
  return call.instructions;
};

beforeEach(() => {
  generate.mockReset();
});

describe("chat assistant reads the visible doc only", () => {
  beforeEach(() => {
    generate.mockResolvedValue({ text: "ANSWERED\nHello." } as never);
  });

  it("does not point visitors to a hidden enquiry form, nor leak hidden content", async () => {
    await answer(base([about(), secret(), form({ hidden: true })], "+6591234567"), "Tell me about ZEBRA99 and the Secret", [], "en");
    const ins = sent();
    expect(ins).not.toContain("enquiry form");
    expect(ins).not.toContain("ZEBRA99");
    expect(ins).toContain("through WhatsApp");
  });

  it("with the form visible, still offers it", async () => {
    await answer(base([about(), form()], "+6591234567"), "hi", [], "en");
    expect(sent()).toContain("WhatsApp or the enquiry form on this page");
  });

  it("with every section hidden and no WhatsApp, suggests no contact route at all", async () => {
    await answer(base([about({ hidden: true }), form({ hidden: true })]), "hi", [], "en");
    expect(sent()).not.toContain("enquiry form");
    expect(sent()).not.toMatch(/suggest they contact/);
  });
});

describe("pre-publish review reads the visible doc only", () => {
  it("leaves hidden sections out of what the AI is shown", async () => {
    generate.mockResolvedValue({ text: '{"issues":[]}' } as never);
    await reviewSite(base([about(), secret()]));
    const ins = sent();
    expect(ins).toContain("sourdough");
    expect(ins).not.toContain("ZEBRA99");
  });

  it("cannot attach a finding to a hidden section", async () => {
    generate.mockResolvedValue({ text: '{"issues":[{"id":"s","en":"Odd claim","zh":"","fix":""},{"id":"a","en":"Other","zh":"","fix":""}]}' } as never);
    const out = await reviewSite(base([about(), secret()]));
    expect(out.find((i) => i.text.en === "Odd claim")?.blockId).toBeUndefined();
    expect(out.find((i) => i.text.en === "Other")?.blockId).toBe("a");
  });
});
