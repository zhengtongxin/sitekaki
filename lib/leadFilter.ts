/** Pure, client-side matching for the owner's Enquiries and Chat questions pages. */

export type FilterableLead = { id: string; name: string; contact: string; message: string; lang: "en" | "zh"; createdAt: string };

export type LeadFilters = {
  query: string;
  source: "all" | "chat" | "form";
  lang: "all" | "en" | "zh";
  range: "all" | "7d" | "30d";
  /** Normalised contact key (see contactKey); empty = any. */
  contact: string;
};

export const NO_FILTERS: LeadFilters = { query: "", source: "all", lang: "all", range: "all", contact: "" };

export const CHAT_PREFIX = /^\s*(\[(Chat|聊天)\]|【聊天】)\s*/i;
export const isFromChat = (message: string): boolean => CHAT_PREFIX.test(message);

const DAY = 86_400_000;

/** Case-insensitive, trimmed; no word boundaries, so 中文 matches as a plain substring. */
export function matchesText(query: string, ...fields: string[]): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const qDigits = q.replace(/[\s()+-]/g, "");
  return fields.some((f) => {
    const l = f.toLowerCase();
    if (l.includes(q)) return true;
    // "8123 4567" or "81234567" should find "+65 8123-4567".
    return /^\d{3,}$/.test(qDigits) && f.replace(/\D/g, "").includes(qDigits);
  });
}

/** Same person, same key: emails lower-cased, phones reduced to digits, anything else trimmed and lower-cased. */
export function contactKey(contact: string): string {
  const v = contact.trim();
  if (!v) return "";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return v.toLowerCase();
  const digits = v.replace(/\D/g, "");
  if (/^\+?[\d\s()-]{7,20}$/.test(v) && digits.length >= 7 && digits.length <= 15) return digits;
  return v.toLowerCase().replace(/\s+/g, " ");
}

/** How many enquiries share each contact key. */
export function contactCounts(leads: FilterableLead[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of leads) {
    const k = contactKey(x.contact);
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

export function filterLeads<T extends FilterableLead>(leads: T[], f: LeadFilters, nowMs: number): T[] {
  const cutoff = f.range === "7d" ? nowMs - 7 * DAY : f.range === "30d" ? nowMs - 30 * DAY : -Infinity;
  return leads.filter((x) => {
    if (f.source !== "all" && isFromChat(x.message) !== (f.source === "chat")) return false;
    if (f.lang !== "all" && x.lang !== f.lang) return false;
    if (new Date(x.createdAt).getTime() < cutoff) return false;
    if (f.contact && contactKey(x.contact) !== f.contact) return false;
    return matchesText(f.query, x.name, x.contact, x.message);
  });
}

export const hasActiveFilters = (f: LeadFilters): boolean =>
  f.query.trim() !== "" || f.source !== "all" || f.lang !== "all" || f.range !== "all" || f.contact !== "";

/** Stable sort by date; ties keep their incoming order. */
export function sortByDate<T extends { createdAt: string }>(rows: T[], order: "newest" | "oldest"): T[] {
  const dir = order === "newest" ? -1 : 1;
  return rows
    .map((r, i) => ({ r, i, t: new Date(r.createdAt).getTime() }))
    .sort((a, b) => (a.t - b.t) * dir || a.i - b.i)
    .map((x) => x.r);
}
