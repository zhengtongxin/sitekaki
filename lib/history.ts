/** Pure undo/redo stacks. `at` is when the last edit was recorded, used to merge rapid edits (typing). */
export interface History<T> {
  past: T[];
  future: T[];
  at: number;
}

export const HISTORY_LIMIT = 50;
export const COALESCE_MS = 800;

export const emptyHistory = <T>(): History<T> => ({ past: [], future: [], at: 0 });

/** Records the state before an edit. Edits under COALESCE_MS apart share one undo step. */
export function record<T>(h: History<T>, prev: T, now: number): History<T> {
  if (h.past.length && h.at && now - h.at < COALESCE_MS) return { past: h.past, future: [], at: now };
  const past = [...h.past, prev];
  return { past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past, future: [], at: now };
}

/**
 * Steps back: returns the restored state and new history, or null when there is nothing to undo.
 * Entries identical to `current` (left behind when an edit is reverted inside the coalescing window)
 * are dropped rather than replayed as a no-op step; if only such entries remain, `doc` is `current`.
 */
export function undo<T>(h: History<T>, current: T): { history: History<T>; doc: T } | null {
  if (!h.past.length) return null;
  let i = h.past.length - 1;
  while (i >= 0 && h.past[i] === current) i--;
  if (i < 0) return { doc: current, history: { past: [], future: h.future, at: 0 } };
  return { doc: h.past[i], history: { past: h.past.slice(0, i), future: [current, ...h.future], at: 0 } };
}

/** Steps forward again after an undo, or null when there is nothing to redo. Skips entries identical to `current`. */
export function redo<T>(h: History<T>, current: T): { history: History<T>; doc: T } | null {
  if (!h.future.length) return null;
  let i = 0;
  while (i < h.future.length && h.future[i] === current) i++;
  if (i >= h.future.length) return { doc: current, history: { past: h.past, future: [], at: 0 } };
  return { doc: h.future[i], history: { past: [...h.past, current], future: h.future.slice(i + 1), at: 0 } };
}
