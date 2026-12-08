import type { Lang } from "./types";

/**
 * Parser for the free-text opening-hours rows an SME site stores
 * ({ days: "Monday – Friday" | "星期一至星期五", time: "7am – 10pm" }).
 *
 * Principle: never guess. Any row we cannot read with certainty makes
 * parseHours return null, and the site then shows no "open now" badge.
 * Also null: a weekday not covered by any row, or covered by two rows.
 *
 * Timezone: the product targets Singapore, and a site has no timezone setting,
 * so "now" is always evaluated in Asia/Singapore (no daylight saving, UTC+8).
 */
export const HOURS_TZ = "Asia/Singapore";

/** Minutes after local midnight. close may equal 1440 (end of day). */
export interface Interval { open: number; close: number }
/** Index 0 = Sunday ... 6 = Saturday. Empty array = closed all day. */
export type Week = Interval[][];
export interface ParsedHours { week: Week; rowDays: number[][] }
export type HoursStatus =
  | { open: true; closesAt: number | null }
  | { open: false; opensAt: number; dayOffset: number; day: number };

const DAY_WORDS: Record<number, string[]> = {
  0: ["sunday", "sun"],
  1: ["monday", "mon"],
  2: ["tuesday", "tues", "tue"],
  3: ["wednesday", "wed"],
  4: ["thursday", "thurs", "thur", "thu"],
  5: ["friday", "fri"],
  6: ["saturday", "sat"],
};
const EN_DAY = new Map<string, number>();
for (const [d, ws] of Object.entries(DAY_WORDS)) for (const w of ws) { EN_DAY.set(w, +d); EN_DAY.set(w + "s", +d); }
const ZH_NUM: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 0, 天: 0 };

const ALL = [0, 1, 2, 3, 4, 5, 6];
const GROUPS: [RegExp, number[]][] = [
  [/^(daily|everyday|every ?day|each ?day|7 ?days( a week)?|seven days|每天|每日|天天|全周|7天)$/, ALL],
  [/^(weekdays?|平日|工作日)$/, [1, 2, 3, 4, 5]],
  [/^(weekends?|周末|週末|双休日)$/, [6, 0]],
];

const norm = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[–—−~～〜]/g, "-")
    .replace(/\s*(?:\bto\b|\bthrough\b|\bthru\b|至|到)\s*/g, "-")
    .replace(/\s+/g, " ")
    .trim();

function singleDay(tok: string): number | null {
  const t = tok.replace(/\.$/, "").trim();
  if (EN_DAY.has(t)) return EN_DAY.get(t)!;
  const m = /^(?:星期|周|週|礼拜|禮拜)([一二三四五六日天])$/.exec(t);
  return m ? ZH_NUM[m[1]] : null;
}

/** "Monday – Friday", "Sat & Sun", "周一、周三", "每天" -> weekday numbers, or null. */
export function parseDays(text: string): number[] | null {
  const s = norm(text).replace(/^(?:on|every|open)\s+/, "");
  if (!s) return null;
  const out = new Set<number>();
  for (const part of s.split(/\s*(?:[,&、，;；/]|\band\b|及|和|与)\s*/)) {
    const p = part.trim();
    if (!p) return null;
    const group = GROUPS.find(([re]) => re.test(p));
    if (group) { group[1].forEach((d) => out.add(d)); continue; }
    const ends = p.split(/\s*-\s*/);
    if (ends.length > 2) return null;
    const a = singleDay(ends[0]);
    const b = ends.length === 2 ? singleDay(ends[1]) : a;
    if (a === null || b === null) return null;
    for (let d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }
  }
  return [...out].sort((x, y) => x - y);
}

const CLOSED = /^(closed|close|休息|休业|歇业|不营业|关门|公休)$/;
const ALL_DAY = /^(?:open )?(?:24 ?(?:hours?|hrs?|h|小时)(?: ?(?:a day|daily|营业))?|24\/7|全天(?:营业)?|all day|round the clock)$/;

const ZH_PM = ["下午", "晚上", "晚间", "夜间"];
const ZH_AM = ["上午", "早上", "早晨", "凌晨"];

/** One clock reading. `marked` = it carried am/pm, a zh period word or HH:MM (so it is unambiguous). */
function parseClock(raw: string): { min: number; marked: boolean } | null {
  const s = raw.trim().replace(/\./g, "");
  if (s === "noon" || s === "中午12点" || s === "中午") return { min: 720, marked: true };
  if (s === "midnight" || s === "午夜") return { min: 0, marked: true };
  let m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(s);
  if (m) {
    const h = +m[1], mi = m[2] ? +m[2] : 0;
    if (mi > 59) return null;
    if (m[3]) {
      if (h < 1 || h > 12) return null;
      return { min: ((h % 12) + (m[3] === "pm" ? 12 : 0)) * 60 + mi, marked: true };
    }
    // No am/pm: only an explicit HH:MM is read, as 24-hour time. A bare "9" is ambiguous.
    if (!m[2] || h > 24 || (h === 24 && mi > 0)) return null;
    return { min: (h % 24) * 60 + mi, marked: true };
  }
  m = /^(上午|早上|早晨|凌晨|下午|晚上|晚间|夜间|中午)?\s*(\d{1,2})(?::(\d{2})|[点时](半|\d{1,2}分?)?)?$/.exec(s.replace(/時/g, "时"));
  if (m && m[1]) {
    const h = +m[2];
    const mi = m[3] ? +m[3] : m[4] === "半" ? 30 : m[4] ? parseInt(m[4], 10) : 0;
    if (mi > 59 || h < 1 || h > 12) return null;
    let h24 = h % 12;
    if (ZH_PM.includes(m[1])) h24 = h === 12 ? (m[1] === "下午" ? 12 : 24) : h + 12;
    else if (m[1] === "中午") h24 = h === 12 ? 12 : h + 12;
    else if (!ZH_AM.includes(m[1])) return null;
    return { min: (h24 % 24) * 60 + mi, marked: true };
  }
  return null;
}

/** "7am – 10pm", "09:00-18:00", "9am-12pm, 2pm-6pm", "Closed / 休息" -> intervals ([] = closed), or null. */
export function parseTimes(text: string): Interval[] | null {
  const s = norm(text);
  if (!s) return null;
  const words = s.split(/[\s/,，、|·]+/).filter(Boolean);
  if (words.length && words.every((w) => CLOSED.test(w))) return [];
  if (ALL_DAY.test(s)) return [{ open: 0, close: 1440 }];
  const out: Interval[] = [];
  for (const part of s.split(/\s*(?:[,，;；&、]|\band\b|\/)\s*/)) {
    const ends = part.split(/\s*-\s*/);
    if (ends.length !== 2) return null;
    const a = parseClock(ends[0]);
    const b = parseClock(ends[1]);
    if (!a || !b || a.min === b.min) return null;
    let close = b.min;
    if (close === 0) close = 1440;
    else if (close < a.min) {
      // Overnight (e.g. 6pm – 2am). Only when it opens in the afternoon or later; "9am – 6am" is more likely a typo.
      if (a.min < 720) return null;
      close += 1440;
    }
    out.push({ open: a.min, close });
  }
  return out;
}

export function parseHours(rows: { days: string; time: string }[]): ParsedHours | null {
  if (!rows.length) return null;
  const week: Week = [[], [], [], [], [], [], []];
  const claimed = new Set<number>();
  const rowDays: number[][] = [];
  for (const r of rows) {
    const days = parseDays(r.days);
    const times = parseTimes(r.time);
    if (!days || !times) return null;
    for (const d of days) {
      if (claimed.has(d)) return null; // two rows for one day: ambiguous
      claimed.add(d);
    }
    rowDays.push(days);
    for (const d of days) {
      for (const iv of times) {
        if (iv.close > 1440) {
          week[d].push({ open: iv.open, close: 1440 });
          week[(d + 1) % 7].push({ open: 0, close: iv.close - 1440 });
        } else week[d].push({ ...iv });
      }
    }
  }
  if (claimed.size !== 7) return null; // a day nobody mentions: do not assume it is closed
  for (const day of week) {
    day.sort((x, y) => x.open - y.open);
    for (let i = 1; i < day.length; i++) if (day[i].open < day[i - 1].close) return null;
  }
  return { week, rowDays };
}

/** Weekday (0 = Sunday) and minutes since midnight in the given timezone. */
export function zonedNow(date: Date, timeZone: string = HOURS_TZ): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = EN_DAY.get(get("weekday").toLowerCase()) ?? 0;
  return { day, minutes: (+get("hour") % 24) * 60 + +get("minute") };
}

export function hoursStatus(week: Week, now: { day: number; minutes: number }): HoursStatus | null {
  const today = week[now.day];
  const cur = today.find((iv) => now.minutes >= iv.open && now.minutes < iv.close);
  if (cur) {
    // Follow the day through midnight when the next day opens at 00:00.
    let close = cur.close;
    let d = now.day;
    for (let i = 0; i < 7 && close % 1440 === 0; i++) {
      d = (d + 1) % 7;
      const next = week[d][0];
      if (!next || next.open !== 0) break;
      close += next.close;
    }
    if (close - cur.close >= 7 * 1440 - 1) return { open: true, closesAt: null };
    return { open: true, closesAt: close % 1440 };
  }
  const later = today.find((iv) => iv.open > now.minutes);
  if (later) return { open: false, opensAt: later.open, dayOffset: 0, day: now.day };
  for (let off = 1; off <= 7; off++) {
    const d = (now.day + off) % 7;
    const iv = week[d][0];
    if (iv) return { open: false, opensAt: iv.open, dayOffset: off, day: d };
  }
  return null; // never opens
}

export function formatClock(min: number, lang: Lang): string {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60), mi = m % 60;
  if (lang === "zh") return `${h}:${String(mi).padStart(2, "0")}`;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${mi ? ":" + String(mi).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`;
}

const SHORT: Record<Lang, string[]> = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  zh: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
};
export const shortDay = (d: number, lang: Lang) => SHORT[lang][d];
