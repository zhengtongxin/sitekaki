"use client";

import { useSyncExternalStore } from "react";
import { Lang } from "@/lib/types";

/**
 * Light / dark / system theme for the owner's screens (not published sites).
 * The choice lives in localStorage; app/_owner/theme.tsx applies it before first paint
 * with a tiny inline script that reads the same key, so keep THEME_KEY in step with it.
 */
export type ThemeChoice = "system" | "light" | "dark";
export const THEME_KEY = "sk-theme";
const ORDER: ThemeChoice[] = ["system", "light", "dark"];
const EVENT = "sk-theme";
// Browser bar colours: the light and dark page background (app/_owner/theme.tsx ownerViewport).
const BAR = { light: "#f3f4f6", dark: "#121419" };

const T = {
  en: { theme: "Theme", system: "System", light: "Light", dark: "Dark", next: "switch to" },
  zh: { theme: "外观", system: "跟随系统", light: "浅色", dark: "深色", next: "切换为" },
};

function read(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function apply(t: ThemeChoice) {
  const root = document.documentElement;
  if (t === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", t);
  // Keep the browser bar in step with an explicit choice; "system" restores the media-based pair.
  // No theme-color meta (published sites, boundary pages): nothing to do.
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    if (m.dataset.media === undefined) m.dataset.media = m.getAttribute("media") ?? "";
    const media = m.dataset.media;
    if (t === "system" && media) m.setAttribute("media", media);
    else m.removeAttribute("media");
    if (media.includes("dark")) m.setAttribute("content", t === "light" ? BAR.light : BAR.dark);
    else m.setAttribute("content", t === "dark" ? BAR.dark : BAR.light);
  });
}

function set(t: ThemeChoice) {
  try {
    if (t === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, t);
  } catch {
    // Private mode or storage blocked: the choice still applies to this page.
  }
  apply(t);
  window.dispatchEvent(new Event(EVENT));
}

let fallback: ThemeChoice | null = null;
function snapshot(): ThemeChoice {
  // When storage is blocked, remember the last choice for this page instead.
  const v = read();
  return v === "system" && fallback ? fallback : v;
}
function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_KEY) return;
    apply(read());
    cb();
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

function choose(t: ThemeChoice) {
  fallback = t;
  set(t);
}

const ICON: Record<ThemeChoice, string> = {
  system: "M3 5h18v11H3zM8 20h8M12 16v4",
  light: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  dark: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
};

function Glyph({ t }: { t: ThemeChoice }) {
  return (
    <svg className="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICON[t]} />
    </svg>
  );
}

/**
 * `button` (default): one small button that cycles System → Light → Dark.
 * `menu`: a captioned System / Light / Dark segmented control for the editor's More menu.
 */
export default function ThemeToggle({ lang, variant = "button" }: { lang: Lang; variant?: "button" | "menu" }) {
  const t = useSyncExternalStore(subscribe, snapshot, () => "system" as ThemeChoice);
  const s = T[lang];
  if (variant === "menu") {
    return (
      <div className="bld-more-row">
        <span className="bld-more-cap" aria-hidden="true">{s.theme}</span>
        <div className="seg theme-seg" role="group" aria-label={s.theme}>
          {ORDER.map((o) => (
            <button key={o} type="button" aria-pressed={t === o} onClick={() => choose(o)}>{s[o]}</button>
          ))}
        </div>
      </div>
    );
  }
  const next = ORDER[(ORDER.indexOf(t) + 1) % ORDER.length];
  const label = `${s.theme}: ${s[t]}`;
  return (
    <button type="button" className="btn theme-tog" aria-label={`${label} (${s.next} ${s[next]})`} title={label} onClick={() => choose(next)}>
      <Glyph t={t} />
    </button>
  );
}
