"use client";

import { useEffect, useState } from "react";
import type { Lang } from "@/lib/types";

/**
 * Polite one-time suggestion for a visitor whose browser language is the site's other language.
 * Renders nothing on the server and until the check passes, so visitors who never see it get no layout shift.
 * When shown it sits in normal flow under the header and pushes the page down (rare, and an overlay could cover the hero heading).
 * Also records a choice when the visitor uses the EN / 中文 switch.
 */
export default function LangSuggest({ slug, lang, hrefs, hint, action, dismiss }: {
  slug: string;
  lang: Lang;
  hrefs: Record<Lang, string>;
  hint: string;
  action: string;
  dismiss: string;
}) {
  const [show, setShow] = useState(false);
  const other: Lang = lang === "zh" ? "en" : "zh";
  const key = `sk-lang:${slug}`;

  const remember = () => {
    try { localStorage.setItem(key, "1"); } catch { /* storage blocked: the suggestion may reappear, which is harmless */ }
  };

  useEffect(() => {
    const links = Array.from(document.querySelectorAll<HTMLElement>(".s-lang a"));
    links.forEach((a) => a.addEventListener("click", remember));
    let seen = false;
    try { seen = !!localStorage.getItem(key); } catch { /* ignore */ }
    const chose = new URLSearchParams(location.search).has("lang");
    if (chose) remember(); // arriving with ?lang= is a choice (a shared link or the switch)
    if (!seen && !chose) {
      const first = (navigator.languages?.[0] || navigator.language || "").toLowerCase();
      const pref: Lang | null = first.startsWith("zh") ? "zh" : first.startsWith("en") ? "en" : null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser language is only known after mount
      if (pref === other) setShow(true);
    }
    return () => links.forEach((a) => a.removeEventListener("click", remember));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, other]);

  if (!show) return null;
  return (
    <div className="s-langbar" lang={other === "zh" ? "zh-Hans" : "en"}>
      <div className="s-wrap s-langbar-in">
        <span className="s-langbar-msg"><span>{hint}</span> <span aria-hidden="true">·</span> <a href={hrefs[other]} hrefLang={other === "zh" ? "zh-Hans" : "en"} onClick={remember}>{action}</a></span>
        <button type="button" className="s-langbar-x" aria-label={dismiss} onClick={() => { remember(); setShow(false); }}>×</button>
      </div>
    </div>
  );
}
