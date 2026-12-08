/** Pure helpers for the visitor chat widget (no React, no DOM globals). */

export const CHAT_MAX_CHARS = 500;
export const CHAT_MAX_STORED = 30;
/** the character counter shows from here on */
export const CHAT_COUNTER_FROM = 400;

export interface ChatMsg {
  role: "user" | "assistant";
  text: string;
  /** the assistant could not answer: offer ways to reach a person */
  handover?: boolean;
  /** the assistant passed the visitor's request to the business */
  lead?: "saved" | "failed" | "test";
  /** a visitor message that never reached the server */
  failed?: boolean;
}

export const chatStorageKey = (slug: string, lang: string, draft?: boolean) =>
  `sk-chat:${slug}:${lang}${draft ? ":draft" : ""}`;

/** Keeps the newest messages only. */
export const capMsgs = (msgs: ChatMsg[], max = CHAT_MAX_STORED) => (msgs.length > max ? msgs.slice(-max) : msgs);

/** What gets stored: no failed sends (their retry button would be meaningless later), capped. */
export function serializeMsgs(msgs: ChatMsg[]): string {
  return JSON.stringify(capMsgs(msgs.filter((m) => !m.failed)));
}

/** Reads stored messages defensively: anything malformed is dropped. */
export function parseMsgs(raw: string | null | undefined): ChatMsg[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: ChatMsg[] = [];
  for (const m of data) {
    if (!m || typeof m !== "object") continue;
    const { role, text, handover, lead } = m as Record<string, unknown>;
    if ((role !== "user" && role !== "assistant") || typeof text !== "string" || !text) continue;
    const msg: ChatMsg = { role, text: text.slice(0, 4000) };
    if (handover === true) msg.handover = true;
    if (lead === "saved" || lead === "failed" || lead === "test") msg.lead = lead;
    out.push(msg);
  }
  return capMsgs(out);
}

/** History sent with a question: only the visitor's own delivered messages. */
export function historyFor(msgs: ChatMsg[], max = 6): { role: "user"; text: string }[] {
  return msgs
    .filter((m) => m.role === "user" && !m.failed)
    .slice(-max)
    .map((m) => ({ role: "user" as const, text: m.text }));
}

/** Enter sends; Shift+Enter is a newline; never send while an IME (中文 input) is composing. */
export function isSendKey(e: { key: string; shiftKey?: boolean; isComposing?: boolean; keyCode?: number }): boolean {
  if (e.key !== "Enter" || e.shiftKey) return false;
  if (e.isComposing || e.keyCode === 229) return false;
  return true;
}

/** Up to `n` distinct, non-empty starter questions. */
export function pickStarters(qs: (string | undefined | null)[] | undefined, n = 3): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const q of qs ?? []) {
    const t = (q ?? "").trim();
    if (!t || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
    if (out.length >= n) break;
  }
  return out;
}
