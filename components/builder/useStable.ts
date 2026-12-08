"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** Returns the same `value` object for as long as `key` is unchanged (so memoized children can skip renders). */
export function useStable<T>(value: T, key: string): T {
  const [s, set] = useState({ key, value });
  if (s.key !== key) {
    set({ key, value });
    return value;
  }
  return s.value;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Fn = (...args: any[]) => any;
type Fns<T> = { [K in keyof T]: Fn };

/**
 * Stable wrappers around callbacks that are recreated every render: the returned object never changes
 * identity and each call runs the latest committed version. Only for event handlers, not render code.
 */
export function useStableCallbacks<T extends Fns<T>>(fns: T): T {
  const latest = useRef(fns);
  useLayoutEffect(() => {
    latest.current = fns;
  });
  const [stable] = useState(() => {
    const out: Record<string, Fn> = {};
    for (const k of Object.keys(fns) as (keyof T & string)[]) out[k] = (...args) => latest.current[k](...args);
    return out as T;
  });
  return stable;
}
