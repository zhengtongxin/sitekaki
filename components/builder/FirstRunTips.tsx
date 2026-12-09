"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Lang, pick } from "@/lib/types";
import { TIPS } from "./strings";
import "@/app/help.css";

const FLAG = "sk-tips-done";
const WIDTH = 260;
const GAP = 12;

/** Whether the first-run tips were already shown (or skipped) on this device. */
export const tipsSeen = (): boolean => {
  try {
    return localStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
};
export const resetTips = () => {
  try {
    localStorage.removeItem(FLAG);
  } catch {}
};

type Step = "text" | "add" | "publish";
const ORDER: Step[] = ["text", "add", "publish"];

const visible = (r: DOMRect, c: DOMRect) => r.width > 0 && r.height > 0 && r.top >= c.top && r.bottom <= c.bottom && r.left >= c.left && r.right <= c.right;

/** The element a step points at, or null when it is not on screen right now. */
function targetOf(step: Step): HTMLElement | null {
  if (step === "publish") return document.querySelector<HTMLElement>(".bld-top .btn.primary");
  const canvas = document.querySelector<HTMLElement>(".bld-canvas");
  if (!canvas) return null;
  const c = canvas.getBoundingClientRect();
  const list = Array.from(canvas.querySelectorAll<HTMLElement>(step === "text" ? ".bld-frame .blk-body [data-ie]" : ".bld-frame .ins-btn"));
  // Prefer a target that is not the very first one, so the tip does not sit against the top of the page.
  const ok = list.filter((el) => visible(el.getBoundingClientRect(), c));
  return ok[step === "add" ? Math.min(1, ok.length - 1) : 0] ?? null;
}

interface Pos { top: number; left: number; cls: "below" | "side" | "side-l" | "above"; arrow: number }

function place(step: Step, el: HTMLElement, h: number): Pos {
  const r = el.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(WIDTH, vw - 24);
  const clampX = (x: number) => Math.max(12, Math.min(x, vw - w - 12));
  if (step === "add") {
    // Beside the "+" (left first: the section's action bar sits to its right), so neither is covered.
    const top = Math.max(12, Math.min(r.top + r.height / 2 - 22, vh - h - 12));
    if (r.left - GAP - w >= 12) return { top, left: r.left - GAP - w, cls: "side-l", arrow: 0 };
    return { top, left: clampX(r.right + GAP), cls: "side", arrow: 0 };
  }
  const cx = r.left + r.width / 2;
  const below = r.bottom + GAP + h <= vh - 8;
  const left = step === "publish" ? clampX(r.right - w) : clampX(cx - w / 2);
  let top = below ? r.bottom + GAP : Math.max(8, r.top - GAP - h);
  // Publish: sit under the panel's tab row rather than over the tabs.
  if (step === "publish") {
    const tabs = document.querySelector<HTMLElement>(".bld-right [role=tablist]");
    if (tabs) top = Math.max(top, tabs.getBoundingClientRect().bottom + 8);
  }
  return { top, left, cls: below ? "below" : "above", arrow: Math.max(14, Math.min(cx - left - 5, w - 24)) };
}

/**
 * Up to three small coach marks, one at a time, the first time an owner opens the editor on this device.
 * Non-modal: they never take focus, never cover the element they point at, and let every click outside
 * their own buttons through. Any interaction with the page, Escape, "Skip all" or the last "Got it" ends them for good.
 */
export default function FirstRunTips({ uiLang, blocked }: { uiLang: Lang; blocked: boolean }) {
  const [on, setOn] = useState(false);
  const [i, setI] = useState(0);
  const [pos, setPos] = useState<Pos | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const t = (k: keyof typeof TIPS) => pick(TIPS[k], uiLang);

  // Shown shortly after the editor settles, and only if never dismissed on this device.
  useEffect(() => {
    if (tipsSeen()) return;
    const id = setTimeout(() => setOn(true), 700);
    return () => clearTimeout(id);
  }, []);

  const finish = useCallback(() => {
    try {
      localStorage.setItem(FLAG, "1");
    } catch {}
    setOn(false);
  }, []);

  const step = ORDER[i];
  const active = on && !blocked;

  const reposition = useCallback(() => {
    const el = targetOf(step);
    setPos(el ? place(step, el, cardRef.current?.offsetHeight ?? 110) : null);
  }, [step]);

  useLayoutEffect(() => {
    if (!active) return;
    reposition();
    let raf = 0;
    const again = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(reposition);
    };
    window.addEventListener("resize", again);
    document.addEventListener("scroll", again, true);
    const ro = new ResizeObserver(again);
    ro.observe(document.body);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", again);
      document.removeEventListener("scroll", again, true);
      ro.disconnect();
    };
  }, [active, reposition]);

  // Re-place once the card has a measured height (above-placement needs it).
  useLayoutEffect(() => {
    if (active && pos) {
      const h = cardRef.current?.offsetHeight;
      const el = targetOf(step);
      if (h && el) {
        const next = place(step, el, h);
        if (next.top !== pos.top || next.left !== pos.left || next.cls !== pos.cls) setPos(next);
      }
    }
  }, [active, pos, step, i]);

  // The "+" the "Add a section" tip points at is shown while the tip is up.
  useEffect(() => {
    if (!active || step !== "publish") return;
    const btn = targetOf("publish");
    btn?.classList.add("tip-ring");
    return () => btn?.classList.remove("tip-ring");
  }, [active, step]);

  useEffect(() => {
    if (!active || step !== "add") return;
    const ins = targetOf("add")?.closest<HTMLElement>(".ins");
    ins?.classList.add("tip-on");
    return () => ins?.classList.remove("tip-on");
  }, [active, step, pos]);

  // The owner has started using the editor (page, Publish) or pressed Escape: the tips are done.
  useEffect(() => {
    if (!active) return;
    const card = () => cardRef.current;
    const onDown = (e: Event) => {
      const n = e.target as Node;
      if (card()?.contains(n)) return;
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest(".bld-canvas, .bld-top .btn.primary")) finish();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) finish();
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("dblclick", onDown, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("dblclick", onDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [active, finish]);

  if (!active) return null;
  const last = i === ORDER.length - 1;
  const text = t(step);
  return createPortal(
    <div
      className={`tips ${pos?.cls ?? "below"}`}
      lang={uiLang === "zh" ? "zh-Hans" : "en"}
      style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, width: Math.min(WIDTH, window.innerWidth - 24), visibility: pos ? "visible" : "hidden" }}
      role="status"
      aria-live="polite"
      aria-label={t("region")}
    >
      <div className="tips-card" ref={cardRef}>
        {pos?.cls !== "side" && pos?.cls !== "side-l" ? <span className="tips-arrow" aria-hidden="true" style={{ left: pos?.arrow }} /> : <span className="tips-arrow" aria-hidden="true" />}
        <p>{text}</p>
        <div className="tips-acts">
          <button type="button" className="tips-skip" onClick={finish}>{t("skip")}</button>
          <span className="tips-n" aria-hidden="true">{pick(TIPS.of, uiLang).replace("{n}", String(i + 1)).replace("{t}", String(ORDER.length))}</span>
          <button type="button" className="tips-next" onClick={() => (last ? finish() : setI(i + 1))}>{last ? t("done") : t("next")}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
