"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import OwnerStyles from "./_owner/OwnerStyles";

const T = {
  en: { h: "Something went wrong", p: "An unexpected error stopped this page. Please try again.", r: "Try again", home: "Home" },
  zh: { h: "出错了", p: "页面遇到意外错误，请重试。", r: "重试", home: "首页" },
};

function detect(): "en" | "zh" {
  const m = document.cookie.match(/(?:^|; )ui_lang=(en|zh)/);
  if (m) return m[1] as "en" | "zh";
  return navigator.language?.toLowerCase().startsWith("zh") ? "zh" : "en";
}

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const [lang, setLang] = useState<"en" | "zh">("en");
  // English on first paint, then the visitor's language once mounted.
  useEffect(() => {
    const l = detect();
    if (l !== "en") setLang(l); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);
  const other = lang === "zh" ? "en" : "zh";
  return (
    <OwnerStyles>
      <main className="status" lang={lang === "zh" ? "zh-Hans" : "en"}>
        <div className="status-card">
          <span className="status-ic" aria-hidden="true"><Icon name="announce" size={22} /></span>
          <h1>{T[lang].h}</h1>
          <p className="status-line">{T[lang].p}</p>
          <p className="status-alt" lang={other === "zh" ? "zh-Hans" : "en"}>{T[other].h}</p>
          <div className="status-actions">
            <button type="button" className="btn primary" onClick={() => retry()}>{T[lang].r}</button>
            <Link href="/" className="btn">{T[lang].home}</Link>
          </div>
        </div>
      </main>
    </OwnerStyles>
  );
}
