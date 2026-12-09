"use client";

import { useEffect, useRef, useState } from "react";
import { Lang } from "@/lib/types";
import { ui } from "@/lib/ui";

export const PAGE_SIZE = 20;

export const fill = (s: string, vars: Record<string, string | number>): string =>
  Object.entries(vars).reduce((acc, [k, v]) => acc.replace(`{${k}}`, String(v)), s);

export function SearchField({ lang, value, onChange, placeholder }: { lang: Lang; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="ow-search">
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={ui("ownSearch", lang)} autoComplete="off" spellCheck={false} />
    </div>
  );
}

/**
 * Pages a list 20 at a time. `more()` reveals the next page and moves focus to the first newly shown item,
 * whose element must have id `${idPrefix}${item.id}` and tabIndex={-1}.
 */
export function usePaging<T extends { id: string }>(items: T[], idPrefix: string, resetKey: string) {
  // The page size resets whenever the filters change (state keyed to resetKey, no effect needed).
  const [state, setState] = useState({ key: resetKey, shown: PAGE_SIZE });
  const shown = state.key === resetKey ? state.shown : PAGE_SIZE;
  const setShown = (n: number) => setState({ key: resetKey, shown: n });
  const focusId = useRef<string | null>(null);
  useEffect(() => {
    if (!focusId.current) return;
    document.getElementById(idPrefix + focusId.current)?.focus();
    focusId.current = null;
  }, [shown, idPrefix]);
  const visible = items.slice(0, shown);
  const more = () => {
    const next = items[visible.length];
    if (next) focusId.current = next.id;
    setShown(visible.length + PAGE_SIZE);
  };
  return { visible, more, total: items.length, remaining: Math.max(0, items.length - visible.length) };
}

export function ShowMoreBar({ lang, shown, total, onMore }: { lang: Lang; shown: number; total: number; onMore: () => void }) {
  if (total <= PAGE_SIZE) return null;
  const left = total - shown;
  return (
    <div className="ow-pager">
      <p className="muted">{fill(ui("ownShowing", lang), { x: shown, n: total })}</p>
      {left > 0 && (
        <button type="button" className="btn" onClick={onMore}>
          {fill(ui("ownShowMoreN", lang), { n: Math.min(PAGE_SIZE, left) })}
        </button>
      )}
    </div>
  );
}

export function CapNote({ lang, count, cap }: { lang: Lang; count: number; cap: number }) {
  if (count !== cap) return null;
  return <p className="ow-cap muted">{fill(ui("ownCapNote", lang), { n: cap })}</p>;
}
