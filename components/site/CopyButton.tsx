"use client";

import { useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/types";
import { st } from "@/lib/siteText";

/** Small "Copy" button for an address or payment number. Uses the Clipboard API; if it is missing or refused, nothing is announced.
 *  Does nothing inside the editor preview (`inert`). The confirmation lives in a polite live region that is always in the page. */
export default function CopyButton({ text, lang, what, inert }: { text: string; lang: Lang; what: string; inert?: boolean }) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    if (inert) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return; // clipboard unavailable or blocked: stay silent rather than claim success
    }
    setDone(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), 2000);
  }

  return (
    <span className="s-copy-wrap">
      <button type="button" className="s-copybtn" onClick={copy} aria-label={`${st("copy", lang)} ${what}`} tabIndex={inert ? -1 : undefined}>
        {st("copy", lang)}
      </button>
      <span className="s-copied" role="status" aria-live="polite">{done ? st("copied", lang) : ""}</span>
    </span>
  );
}
