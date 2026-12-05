import { describe, expect, it } from "vitest";
import { COALESCE_MS, emptyHistory, HISTORY_LIMIT, record, redo, undo } from "../lib/history";

describe("history", () => {
  it("caps past at the limit, dropping the oldest", () => {
    let h = emptyHistory<number>();
    for (let i = 0; i < HISTORY_LIMIT + 10; i++) h = record(h, i, i * 10_000);
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    expect(h.past[0]).toBe(10);
    expect(h.past.at(-1)).toBe(HISTORY_LIMIT + 9);
  });

  it("coalesces edits closer together than the window", () => {
    let h = emptyHistory<string>();
    h = record(h, "", 1000);
    h = record(h, "a", 1000 + COALESCE_MS - 1);
    h = record(h, "ab", 1000 + 2 * (COALESCE_MS - 1));
    expect(h.past).toEqual([""]);
    h = record(h, "abc", 1000 + 2 * (COALESCE_MS - 1) + COALESCE_MS);
    expect(h.past).toEqual(["", "abc"]);
  });

  it("clears redo on a new edit", () => {
    let h = record(emptyHistory<number>(), 1, 0);
    const u = undo(h, 2)!;
    expect(u.history.future).toEqual([2]);
    h = record(u.history, 1, 10_000);
    expect(h.future).toEqual([]);
    expect(redo(h, 3)).toBeNull();
  });

  it("round-trips undo and redo", () => {
    let h = emptyHistory<string>();
    h = record(h, "a", 0);
    h = record(h, "b", 10_000);
    let cur = "c";
    const u1 = undo(h, cur)!;
    cur = u1.doc;
    const u2 = undo(u1.history, cur)!;
    cur = u2.doc;
    expect(cur).toBe("a");
    expect(undo(u2.history, cur)).toBeNull();
    const r1 = redo(u2.history, cur)!;
    const r2 = redo(r1.history, r1.doc)!;
    expect([r1.doc, r2.doc]).toEqual(["b", "c"]);
    expect(r2.history.past).toEqual(["a", "b"]);
    expect(r2.history.future).toEqual([]);
    // An edit right after undo/redo starts a new step instead of merging.
    expect(record(r2.history, "c", 1).past).toEqual(["a", "b", "c"]);
  });

  it("skips entries identical to the current state instead of replaying a no-op", () => {
    const d0 = { v: 0 };
    const d1 = { v: 1 };
    // An edit reverted inside the coalescing window leaves past's top equal to the current doc.
    let h = record(emptyHistory<object>(), d0, 1000); // edit d0 -> d1
    h = record(h, d1, 1100); // revert d1 -> d0, coalesced
    expect(h.past).toEqual([d0]);
    const u = undo(h, d0)!;
    expect(u.doc).toBe(d0);
    expect(u.history.past).toEqual([]);
    expect(u.history.future).toEqual([]);
    expect(undo(u.history, d0)).toBeNull();
  });

  it("undo steps past stale identical entries to the previous real state", () => {
    const a = { v: "a" };
    const b = { v: "b" };
    const h = { past: [a, b], future: [], at: 0 };
    const u = undo(h, b)!;
    expect(u.doc).toBe(a);
    expect(u.history.past).toEqual([]);
    expect(u.history.future[0]).toBe(b);
  });

  it("redo skips identical entries and drops them when nothing else remains", () => {
    const a = { v: "a" };
    const b = { v: "b" };
    const r = redo({ past: [], future: [a, b], at: 0 }, a)!;
    expect(r.doc).toBe(b);
    expect(r.history.past[0]).toBe(a);
    expect(r.history.future).toEqual([]);
    const r2 = redo({ past: [b], future: [a], at: 0 }, a)!;
    expect(r2.doc).toBe(a);
    expect(r2.history).toEqual({ past: [b], future: [], at: 0 });
  });
});
