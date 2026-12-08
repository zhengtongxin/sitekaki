"use client";

import { Dispatch, SetStateAction, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

/** Phone layout (matches the @media query in app/builder-mobile.css). */
const PHONE_MQ = "(max-width: 767px)";
const subscribePhone = (cb: () => void) => {
  const m = window.matchMedia(PHONE_MQ);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
export function usePhone() {
  return useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE_MQ).matches, () => false);
}

const RM_MQ = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const m = window.matchMedia(RM_MQ);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
/** The system asks for reduced motion (drag-and-drop then moves sections without animating). */
export function useReducedMotion() {
  return useSyncExternalStore(subscribeRM, () => window.matchMedia(RM_MQ).matches, () => false);
}

/**
 * Top bar: as it runs out of room, lower-priority actions go icon-only (level 1), then into a
 * "More" disclosure (level 2), then the back link goes icon-only and the title may shrink (level 3).
 * The level is measured, so it adapts to the language, the save status and the buttons shown:
 * `widthKey` must change whenever anything that changes the bar's content width changes.
 * Also closes the More menu on an outside pointer press or Escape.
 */
export function useTopBarLevel(widthKey: string, moreOpen: boolean, setMoreOpen: Dispatch<SetStateAction<boolean>>) {
  const topRef = useRef<HTMLElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);
  const [topW, setTopW] = useState(0);
  const [lv, setLv] = useState(0);
  const lvKey = `${topW}|${widthKey}`;
  const [lvFor, setLvFor] = useState(lvKey);
  // Start again from the roomiest layout whenever something that changes the bar's width changes
  // (not while the More menu is open, so it never disappears under the pointer or focus).
  if (lvFor !== lvKey && !moreOpen) {
    setLvFor(lvKey);
    setLv(0);
  }
  // Content growing without the bar changing width (user text-spacing or font-size styles, a late
  // web font) only re-checks for overflow: the level can go up but is not reset, so this cannot loop.
  const [grew, setGrew] = useState(0);
  useLayoutEffect(() => {
    const el = topRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTopW(el.clientWidth));
    ro.observe(el);
    const inner = new ResizeObserver(() => setGrew((n) => n + 1));
    for (const c of Array.from(el.children)) inner.observe(c);
    return () => {
      ro.disconnect();
      inner.disconnect();
    };
  }, []);
  useLayoutEffect(() => {
    const el = topRef.current;
    if (el && lv < 3 && el.scrollWidth > el.clientWidth + 1) setLv(lv + 1);
  }, [lv, lvKey, grew]);
  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMoreOpen(false);
      moreBtnRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [moreOpen, setMoreOpen]);
  return { topRef, moreRef, moreBtnRef, lv };
}
