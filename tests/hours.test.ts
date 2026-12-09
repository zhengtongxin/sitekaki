import { describe, expect, it } from "vitest";
import { formatClock, hoursStatus, parseDays, parseHours, parseTimes, zonedNow } from "@/lib/hours";

const H = 60;
const row = (days: string, time: string) => ({ days, time });
const demo = [row("Monday – Friday", "7am – 10pm"), row("Saturday", "9am – 6pm"), row("Sunday", "9am – 1pm")];
const demoZh = [row("星期一至星期五", "7am – 10pm"), row("星期六", "9am – 6pm"), row("星期日", "9am – 1pm")];
/** Singapore wall-clock time (UTC+8, no DST) to a Date. 2026-12-07 is a Monday. */
const sg = (day: number, hh: number, mm = 0) => new Date(Date.UTC(2026, 11, 6 + day, hh - 8, mm));

describe("zonedNow", () => {
  it("reads the weekday and minutes in Singapore", () => {
    expect(zonedNow(new Date("2026-12-07T02:30:00Z"))).toEqual({ day: 1, minutes: 10 * H + 30 });
    expect(zonedNow(new Date("2026-12-06T16:00:00Z"))).toEqual({ day: 1, minutes: 0 }); // midnight rolls the weekday
    expect(zonedNow(new Date("2026-12-06T15:59:00Z"))).toEqual({ day: 0, minutes: 23 * H + 59 });
  });
});

describe("parseDays", () => {
  it.each([
    ["Monday – Friday", [1, 2, 3, 4, 5]],
    ["Mon-Fri", [1, 2, 3, 4, 5]],
    ["Monday to Friday", [1, 2, 3, 4, 5]],
    ["Saturday", [6]],
    ["Sat & Sun", [0, 6]],
    ["Mon, Wed and Fri", [1, 3, 5]],
    ["Fri – Mon", [0, 1, 5, 6]],
    ["Daily", [0, 1, 2, 3, 4, 5, 6]],
    ["Weekends", [0, 6]],
    ["Weekdays", [1, 2, 3, 4, 5]],
    ["星期一至星期五", [1, 2, 3, 4, 5]],
    ["周一至周五", [1, 2, 3, 4, 5]],
    ["周一到周五", [1, 2, 3, 4, 5]],
    ["星期日", [0]],
    ["星期天", [0]],
    ["周六、周日", [0, 6]],
    ["礼拜三", [3]],
    ["每天", [0, 1, 2, 3, 4, 5, 6]],
    ["周末", [0, 6]],
  ])("%s", (text, days) => expect(parseDays(text)).toEqual(days));

  it.each(["", "Day", "Public holidays", "Mon - Blursday", "Mon-Wed-Fri", "周七", "Weekdays-Sun", "by appointment"])("rejects %j", (text) => {
    expect(parseDays(text)).toBeNull();
  });
});

describe("parseTimes", () => {
  it.each([
    ["7am – 10pm", [{ open: 7 * H, close: 22 * H }]],
    ["9am - 6pm", [{ open: 9 * H, close: 18 * H }]],
    ["09:00-18:00", [{ open: 9 * H, close: 18 * H }]],
    ["9:30am to 5:45pm", [{ open: 9 * H + 30, close: 17 * H + 45 }]],
    ["12pm – 12am", [{ open: 12 * H, close: 24 * H }]],
    ["12am – 6am", [{ open: 0, close: 6 * H }]],
    ["09:00 – 24:00", [{ open: 9 * H, close: 24 * H }]],
    ["6pm – 2am", [{ open: 18 * H, close: 26 * H }]],
    ["18:00-02:00", [{ open: 18 * H, close: 26 * H }]],
    ["9am-12pm, 2pm-6pm", [{ open: 9 * H, close: 12 * H }, { open: 14 * H, close: 18 * H }]],
    ["上午9点至晚上10点", [{ open: 9 * H, close: 22 * H }]],
    ["上午9点 - 下午6点30分", [{ open: 9 * H, close: 18 * H + 30 }]],
    ["早上8点半 - 晚上9点", [{ open: 8 * H + 30, close: 21 * H }]],
    ["9:00 - 17:00", [{ open: 9 * H, close: 17 * H }]],
    ["12:00-02:00", [{ open: 12 * H, close: 26 * H }]],
    ["10pm – 11am", [{ open: 22 * H, close: 35 * H }]],
    ["下午6点至凌晨2点", [{ open: 18 * H, close: 26 * H }]],
    ["9am – 6pm, 7pm – 11:30pm", [{ open: 9 * H, close: 18 * H }, { open: 19 * H, close: 23 * H + 30 }]],
    ["24 hours", [{ open: 0, close: 24 * H }]],
    ["24小时", [{ open: 0, close: 24 * H }]],
    ["Closed", []],
    ["休息", []],
    ["Closed / 休息", []],
  ])("%s", (text, expected) => expect(parseTimes(text)).toEqual(expected));

  it.each(["", "9-6", "9 – 18", "9am – late", "By appointment", "9am", "13am – 2pm", "9am – 9am", "9am – 6am", "9:75am – 5pm", "10am – 4pm (lunch 1-2)", "Closed on public holidays",
    // ambiguous: bare or mixed ranges whose close is not after the open, or unmarked times that could be am or pm
    "12:30 - 9:30", "12pm-9:30", "12:30 - 9:30pm", "9 - 5pm", "9 – 5", "9:00 - 5pm", "9:00 - 5:00", "1:00 - 5:00", "9:00 - 12:30", "09:00 - 5:00", "9am - 17:00", "12:30pm - 09:30",
    // overnight needs both ends marked; and a sensible shape
    "6pm - 02:00", "18:00 - 2am", "2pm – 1pm", "09:00-02:00", "晚上6点 - 2:00"])(
    "rejects %j (never guess)",
    (text) => expect(parseTimes(text)).toBeNull(),
  );
});

describe("parseHours", () => {
  it("parses the seeded English and 中文 demo rows", () => {
    for (const rows of [demo, demoZh]) {
      const p = parseHours(rows)!;
      expect(p).not.toBeNull();
      expect(p.rowDays).toEqual([[1, 2, 3, 4, 5], [6], [0]]);
      expect(p.week[3]).toEqual([{ open: 7 * H, close: 22 * H }]);
    }
  });

  it("parses the starter rows with 'Closed / 休息'", () => {
    const p = parseHours([row("Monday – Friday", "9am – 6pm"), row("Saturday", "10am – 4pm"), row("Sunday", "Closed / 休息")])!;
    expect(p.week[0]).toEqual([]);
  });

  it("returns null when any single row cannot be read", () => {
    expect(parseHours([...demo.slice(0, 2), row("Sunday", "by appointment")])).toBeNull();
    expect(parseHours([...demo.slice(0, 2), row("Public holidays", "Closed")])).toBeNull();
    expect(parseHours([row("Day", "9am – 6pm"), ...demo])).toBeNull(); // the builder's blank "Day" row
  });

  it("returns null when a weekday is missing or claimed twice", () => {
    expect(parseHours(demo.slice(0, 2))).toBeNull();
    expect(parseHours([...demo, row("Wednesday", "9am – 1pm")])).toBeNull();
    expect(parseHours([])).toBeNull();
  });

  it("splits overnight hours across midnight", () => {
    const p = parseHours([row("Mon – Sat", "6pm – 2am"), row("Sunday", "Closed")])!;
    expect(p.week[1]).toEqual([{ open: 18 * H, close: 24 * H }]); // Sunday is closed, so nothing spills into Monday
    expect(p.week[2]).toEqual([{ open: 0, close: 2 * H }, { open: 18 * H, close: 24 * H }]);
    expect(p.week[0]).toEqual([{ open: 0, close: 2 * H }]); // Saturday night runs into Sunday
  });
});

describe("hoursStatus", () => {
  const week = parseHours(demo)!.week;
  const at = (d: Date) => hoursStatus(week, zonedNow(d));

  it("is open with the closing time", () => {
    expect(at(sg(1, 10, 30))).toEqual({ open: true, closesAt: 22 * H });
    expect(at(sg(1, 7, 0))).toEqual({ open: true, closesAt: 22 * H }); // opening minute is open
    expect(at(sg(6, 17, 59))).toEqual({ open: true, closesAt: 18 * H });
  });

  it("closes exactly at closing time and reports the next opening tomorrow", () => {
    expect(at(sg(1, 22, 0))).toEqual({ open: false, opensAt: 7 * H, dayOffset: 1, day: 2 });
  });

  it("reports opening later today", () => {
    expect(at(sg(1, 5, 15))).toEqual({ open: false, opensAt: 7 * H, dayOffset: 0, day: 1 });
  });

  it("skips closed days", () => {
    const w = parseHours([row("Mon – Fri", "9am – 6pm"), row("Sat & Sun", "Closed")])!.week;
    expect(hoursStatus(w, zonedNow(sg(5, 19)))).toEqual({ open: false, opensAt: 9 * H, dayOffset: 3, day: 1 });
  });

  it("follows an overnight session through midnight", () => {
    const w = parseHours([row("Mon – Sat", "6pm – 2am"), row("Sunday", "Closed")])!.week;
    expect(hoursStatus(w, { day: 1, minutes: 19 * H })).toEqual({ open: true, closesAt: 2 * H });
    expect(hoursStatus(w, { day: 2, minutes: 1 * H })).toEqual({ open: true, closesAt: 2 * H });
    expect(hoursStatus(w, { day: 0, minutes: 3 * H })).toMatchObject({ open: false, day: 1, opensAt: 18 * H });
  });

  it("handles always-open and never-open", () => {
    expect(hoursStatus(parseHours([row("Daily", "24 hours")])!.week, { day: 3, minutes: 100 })).toEqual({ open: true, closesAt: null });
    expect(hoursStatus(parseHours([row("Daily", "Closed")])!.week, { day: 3, minutes: 100 })).toBeNull();
  });
});

describe("formatClock", () => {
  it("formats per language", () => {
    expect(formatClock(7 * H, "en")).toBe("7am");
    expect(formatClock(22 * H, "en")).toBe("10pm");
    expect(formatClock(12 * H + 30, "en")).toBe("12:30pm");
    expect(formatClock(0, "en")).toBe("12am");
    expect(formatClock(22 * H, "zh")).toBe("22:00");
  });
});
