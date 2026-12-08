import { describe, expect, it } from "vitest";
import { applyOps, cloneBlock, END, firstTouched, historyKeyDir, insertBlock, MAX_BLOCKS, reorder, sectionCtxKey, setBlockData } from "@/components/builder/docOps";
import { DESKTOP_W, previewScale } from "@/components/builder/usePreviewScale";
import { demoDoc } from "@/lib/seed";
import type { Block } from "@/lib/types";

const blk = (id: string, type: Block["type"] = "about"): Block => ({ id, type, data: {} });
const ids = (bs: Block[]) => bs.map((b) => b.id);

describe("insertBlock", () => {
  it("inserts before a section, or at the end", () => {
    const bs = [blk("a"), blk("b")];
    expect(ids(insertBlock(bs, blk("x"), "b"))).toEqual(["a", "x", "b"]);
    expect(ids(insertBlock(bs, blk("x"), null))).toEqual(["a", "b", "x"]);
    expect(ids(insertBlock(bs, blk("x"), "missing"))).toEqual(["a", "b", "x"]);
  });
  it("leaves a full page unchanged", () => {
    const bs = Array.from({ length: MAX_BLOCKS }, (_, i) => blk(`b${i}`));
    expect(insertBlock(bs, blk("x"), null)).toBe(bs);
  });
});

describe("reorder", () => {
  const bs = [blk("a"), blk("b"), blk("c")];
  it("moves onto another section or the end zone", () => {
    expect(ids(reorder(bs, "a", "c"))).toEqual(["b", "c", "a"]);
    expect(ids(reorder(bs, "c", "a"))).toEqual(["c", "a", "b"]);
    expect(ids(reorder(bs, "a", END))).toEqual(["b", "c", "a"]);
  });
  it("ignores unknown ids", () => {
    expect(reorder(bs, "zz", "a")).toBe(bs);
    expect(reorder(bs, "a", "zz")).toBe(bs);
  });
});

describe("setBlockData / cloneBlock", () => {
  it("replaces one section's data only", () => {
    const bs = [blk("a"), blk("b")];
    const next = setBlockData(bs, "b", { title: "x" });
    expect(next[0]).toBe(bs[0]);
    expect(next[1].data).toEqual({ title: "x" });
  });
  it("gives the copy and its list items fresh ids", () => {
    const b: Block = { id: "a", type: "services", data: { items: [{ id: "i1", name: "x" }] } };
    const c = cloneBlock(b);
    expect(c.id).not.toBe("a");
    expect(c.data.items[0].id).not.toBe("i1");
    expect(b.data.items[0].id).toBe("i1");
  });
});

describe("applyOps", () => {
  it("adds, updates, moves and removes sections", () => {
    const d = { ...demoDoc(), blocks: [blk("a"), blk("b"), blk("c")] };
    const next = applyOps(d, [
      { op: "add", block: blk("n"), before: "b" },
      { op: "update", id: "a", data: { title: "t" } },
      { op: "move", id: "c", before: "a" },
      { op: "remove", id: "b" },
    ] as never);
    expect(ids(next.blocks)).toEqual(["c", "a", "n"]);
    expect(next.blocks[1].data).toEqual({ title: "t" });
    expect(ids(d.blocks)).toEqual(["a", "b", "c"]);
  });
  it("finds the first added or updated section", () => {
    expect(firstTouched([{ op: "remove", id: "x" }, { op: "update", id: "u", data: {} }] as never)).toBe("u");
    expect(firstTouched([{ op: "add", block: blk("n") }] as never)).toBe("n");
    expect(firstTouched([] as never)).toBeNull();
  });
});

describe("sectionCtxKey", () => {
  it("ignores edits inside sections but not site-level values they render", () => {
    const d = demoDoc();
    const k = sectionCtxKey(d, "en", "s");
    const edited = { ...d, blocks: d.blocks.map((b, i) => (i === 1 ? { ...b, data: { ...b.data, title: { en: "x", zh: "x" } } } : b)) };
    expect(sectionCtxKey(edited, "en", "s")).toBe(k);
    expect(sectionCtxKey(d, "zh", "s")).not.toBe(k);
    expect(sectionCtxKey({ ...d, whatsapp: "6512345678" }, "en", "s")).not.toBe(k);
    expect(sectionCtxKey({ ...d, name: { en: "New", zh: "新" } }, "en", "s")).not.toBe(k);
    expect(sectionCtxKey({ ...d, blocks: d.blocks.filter((b) => b.type !== "contact") }, "en", "s")).not.toBe(k);
  });
});

describe("historyKeyDir", () => {
  const k = (key: string, m: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }> = {}) =>
    historyKeyDir({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...m });
  it("maps the undo/redo shortcuts", () => {
    expect(k("z", { ctrlKey: true })).toBe(-1);
    expect(k("Z", { metaKey: true, shiftKey: true })).toBe(1);
    expect(k("y", { ctrlKey: true })).toBe(1);
    expect(k("y", { metaKey: true })).toBe(0);
    expect(k("z")).toBe(0);
    expect(k("z", { ctrlKey: true, altKey: true })).toBe(0);
  });
});

describe("previewScale", () => {
  it("scales a desktop-width layout into the available width", () => {
    expect(previewScale(600, true)).toEqual({ scaled: true, vw: DESKTOP_W, scale: 0.5, zoom: 50 });
    expect(previewScale(1500, true)).toEqual({ scaled: true, vw: 1500, scale: 1, zoom: 100 });
    expect(previewScale(600, false)).toEqual({ scaled: false, vw: 0, scale: 1, zoom: 100 });
    expect(previewScale(0, true).scaled).toBe(false);
  });
});
