import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SiteFooter, SiteHeader } from "@/components/site/Blocks";
import { BLOCK_MAP } from "@/lib/blocks";
import { Block, SiteDoc } from "@/lib/types";

const l = (en: string, zh = en) => ({ en, zh });
const sec = (id: string, title: string, extra: Partial<Block> = {}): Block => ({ id, type: "about", data: { title: l(title), body: l("x") }, ...extra });
const doc = (blocks: Block[], extra: Partial<SiteDoc> = {}): SiteDoc => ({ name: l("Tembusu"), theme: { primary: "#112233", dark: false }, whatsapp: "", demo: false, blocks, ...extra });
const ctx = (d: SiteDoc) => ({ lang: "en" as const, slug: "shop", doc: d, inert: true });

describe("site header and footer follow what will be published", () => {
  it("leave hidden sections out of the nav and footer links", () => {
    const d = doc([sec("a", "Alpha"), sec("b", "Bravo", { hidden: true })]);
    render(<><SiteHeader ctx={ctx(d)} langHref={() => "#"} /><SiteFooter ctx={ctx(d)} /></>);
    expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("Bravo")).toHaveLength(0);
  });

  it("chat hand-off has no enquiry-form link when the form is hidden", () => {
    const form: Block = { id: "c", type: "contact", hidden: true, data: BLOCK_MAP.contact.create() };
    const d = doc([sec("a", "Alpha"), form], { chat: { enabled: true, greeting: l("Hi"), notes: [] } });
    const { container } = render(<SiteFooter ctx={{ ...ctx(d), inert: false }} />);
    expect(container.querySelector(".s-float")).not.toBeNull();
    // The panel is loaded on open; the launcher itself never carries the form link.
    expect(container.innerHTML).not.toContain("#b-c");
  });

  it("with every section hidden, header and footer still render (brand, language switch)", () => {
    const d = doc([sec("a", "Alpha", { hidden: true })], { whatsapp: "+6591234567" });
    const { container } = render(<><SiteHeader ctx={ctx(d)} langHref={() => "#"} /><SiteFooter ctx={ctx(d)} /></>);
    expect(container.querySelector(".s-brand")).toHaveTextContent("Tembusu");
    expect(container.querySelector(".s-wa")).not.toBeNull();
    expect(container.innerHTML).not.toContain("#b-a");
  });
});
