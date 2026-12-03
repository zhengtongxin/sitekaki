"use client";

import { useRouter } from "next/navigation";
import { Lang } from "@/lib/types";
import { UI_COOKIE } from "@/lib/ui";

/** Switches the language of the platform's own screens (not the site being built). */
export default function UiLangToggle({ lang }: { lang: Lang }) {
  const router = useRouter();
  const set = (l: Lang) => {
    document.cookie = `${UI_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  return (
    <div className="seg" role="group" aria-label="Interface language">
      <button type="button" aria-pressed={lang === "en"} onClick={() => set("en")}>EN</button>
      <button type="button" aria-pressed={lang === "zh"} onClick={() => set("zh")}>中文</button>
    </div>
  );
}
