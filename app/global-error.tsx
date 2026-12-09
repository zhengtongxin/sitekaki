"use client";

import { useEffect, useState } from "react";
import OwnerStyles from "./_owner/OwnerStyles";

const T = {
  en: { h: "Something went wrong", p: "An unexpected error stopped this page. Please try again.", r: "Try again" },
  zh: { h: "出错了", p: "页面遇到意外错误，请重试。", r: "重试" },
};

function detect(): "en" | "zh" {
  const m = document.cookie.match(/(?:^|; )ui_lang=(en|zh)/);
  if (m) return m[1] as "en" | "zh";
  return navigator.language?.toLowerCase().startsWith("zh") ? "zh" : "en";
}

export default function GlobalError({ retry }: { error?: unknown; retry: () => void }) {
  const [lang, setLang] = useState<"en" | "zh">("en");
  // "light" / "dark" once the stored choice is read; undefined follows the system scheme (CSS media query).
  const [theme, setTheme] = useState<"light" | "dark">();
  useEffect(() => {
    const l = detect();
    if (l !== "en") setLang(l); // eslint-disable-line react-hooks/set-state-in-effect
    try {
      const t = localStorage.getItem("sk-theme"); // same key as components/ThemeToggle.tsx
      if (t === "light" || t === "dark") setTheme(t);
    } catch {
      // Storage blocked: keep following the system scheme.
    }
  }, []);
  const other = lang === "zh" ? "en" : "zh";
  return (
    <html lang={lang === "zh" ? "zh-Hans" : "en"} data-theme={theme}>
      <body className="status-bare">
        <OwnerStyles>
          <main className="status">
            <div className="status-card">
              <span className="status-ic" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8v5M12 17h.01M12 3l10 18H2z" /></svg>
              </span>
              <h1>{T[lang].h}</h1>
              <p className="status-line">{T[lang].p}</p>
              <p className="status-alt" lang={other === "zh" ? "zh-Hans" : "en"}>{T[other].h}</p>
              <div className="status-actions">
                <button type="button" className="btn primary" onClick={() => retry()}>{T[lang].r}</button>
              </div>
            </div>
          </main>
        </OwnerStyles>
      </body>
    </html>
  );
}
