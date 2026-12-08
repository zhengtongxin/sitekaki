import { describe, it, expect } from "vitest";
import { capMsgs, chatStorageKey, historyFor, isSendKey, parseMsgs, pickStarters, serializeMsgs, ChatMsg } from "../lib/chatUi";

describe("chat widget helpers", () => {
  it("sends only the visitor's own delivered messages as history", () => {
    const msgs: ChatMsg[] = [
      { role: "user", text: "a" },
      { role: "assistant", text: "I said something" },
      { role: "user", text: "b", failed: true },
      { role: "user", text: "c" },
    ];
    expect(historyFor(msgs)).toEqual([{ role: "user", text: "a" }, { role: "user", text: "c" }]);
  });

  it("Enter sends, Shift+Enter and IME composition do not", () => {
    expect(isSendKey({ key: "Enter" })).toBe(true);
    expect(isSendKey({ key: "Enter", shiftKey: true })).toBe(false);
    expect(isSendKey({ key: "Enter", isComposing: true })).toBe(false);
    expect(isSendKey({ key: "Enter", keyCode: 229 })).toBe(false);
    expect(isSendKey({ key: "a" })).toBe(false);
  });

  it("stores at most 30 messages, without failed sends, and reads back defensively", () => {
    const many: ChatMsg[] = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", text: `m${i}` }));
    expect(capMsgs(many)).toHaveLength(30);
    const back = parseMsgs(serializeMsgs([...many, { role: "user", text: "x", failed: true }]));
    expect(back).toHaveLength(30);
    expect(back.at(-1)?.text).toBe("m39");
    expect(parseMsgs("not json")).toEqual([]);
    expect(parseMsgs(JSON.stringify([{ role: "system", text: "x" }, { role: "assistant", text: "<b>", lead: "evil" }]))).toEqual([
      { role: "assistant", text: "<b>" },
    ]);
  });

  it("keys storage by slug, language and draft mode", () => {
    expect(chatStorageKey("s", "en")).not.toBe(chatStorageKey("s", "zh"));
    expect(chatStorageKey("s", "en", true)).not.toBe(chatStorageKey("s", "en"));
  });

  it("picks up to 3 distinct starters", () => {
    expect(pickStarters(["a", "", "a", "b", "c", "d"])).toEqual(["a", "b", "c"]);
    expect(pickStarters(undefined)).toEqual([]);
  });
});
