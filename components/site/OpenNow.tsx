"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Lang } from "@/lib/types";
import { st } from "@/lib/siteText";
import { formatClock, hoursStatus, parseHours, shortDay, zonedNow } from "@/lib/hours";

/**
 * Opening-hours table plus an "Open now" badge. The server render and the first
 * client render are identical (no badge, no highlighted row); the clock is read
 * only after hydration, via useSyncExternalStore, so there is no mismatch.
 */
const subscribe = (cb: () => void) => {
  const id = setInterval(cb, 30_000);
  return () => clearInterval(id);
};
const minuteNow = () => Math.floor(Date.now() / 60_000);
const noClock = () => null;

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

export default function OpenNow({ rows, lang }: { rows: { id: string; days: string; time: string }[]; lang: Lang }) {
  const parsed = useMemo(() => parseHours(rows), [rows]);
  const minute = useSyncExternalStore(subscribe, minuteNow, noClock);
  const now = parsed && minute !== null ? zonedNow(new Date(minute * 60_000)) : null;
  const status = parsed && now ? hoursStatus(parsed.week, now) : null;

  let label = "";
  if (status) {
    const sep = " · ";
    if (status.open) {
      label = status.closesAt === null ? st("open24", lang) : st("openNow", lang) + sep + fill(st("closesAt", lang), { t: formatClock(status.closesAt, lang) });
    } else {
      const t = formatClock(status.opensAt, lang);
      const when =
        status.dayOffset === 0 ? fill(st("opensAt", lang), { t })
        : status.dayOffset === 1 ? fill(st("opensTomorrow", lang), { t })
        : fill(st("opensDay", lang), { d: shortDay(status.day, lang), t });
      label = st("closedNow", lang) + sep + when;
    }
  }

  return (
    <div className="s-hours">
      {status && (
        <p className="s-open" data-open={status.open ? "true" : "false"}>
          <span className="s-open-dot" aria-hidden="true" />
          {label}
        </p>
      )}
      <table className="s-hours-table">
        <tbody>
          {rows.map((r, i) => {
            const today = !!(parsed && now && parsed.rowDays[i]?.includes(now.day));
            return (
              <tr key={r.id} data-today={today ? "true" : undefined}>
                <th scope="row">
                  {r.days}
                  {today && <span className="s-today">{st("today", lang)}</span>}
                </th>
                <td>{r.time}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
