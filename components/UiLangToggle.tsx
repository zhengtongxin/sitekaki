"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Lang } from "@/lib/types";
import { UI_COOKIE } from "@/lib/ui";

/** Switches the language of the platform's own screens (not the site being built). */
export default function UiLangToggle({ lang }: { lang: Lang }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (l: Lang) => {
    if (l === lang) return;
    document.cookie = `${UI_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    start(() => router.refresh());
  };
  return (
    <div className="seg ui-lang" role="group" aria-label={lang === "zh" ? "界面语言" : "Interface language"} aria-busy={pending}>
      <button type="button" lang="en" aria-pressed={lang === "en"} onClick={() => set("en")}>EN</button>
      <button type="button" lang="zh-Hans" aria-pressed={lang === "zh"} onClick={() => set("zh")}>中文</button>
    </div>
  );
}
