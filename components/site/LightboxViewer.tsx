"use client";

import { useEffect, useRef } from "react";
import type { Lang } from "@/lib/types";
import { st } from "@/lib/siteText";
import type { GalleryItem } from "./Lightbox";

/* eslint-disable @next/next/no-img-element */

/** The photo viewer dialog. Loaded on demand by Gallery (components/site/Lightbox.tsx) on the first thumbnail activation. */
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export default function LightboxViewer({ items, index, setIndex, onClose, lang }: {
  items: GalleryItem[]; index: number; setIndex: (i: number) => void; onClose: () => void; lang: Lang;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const many = items.length > 1;
  const it = items[index];
  const go = (delta: number) => setIndex((index + delta + items.length) % items.length);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (!dlg.open) dlg.showModal(); // native modal: focus trap, inert page, Escape
    const root = document.documentElement;
    const body = document.body;
    const prev = { overflow: root.style.overflow, pad: body.style.paddingRight };
    const bar = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    if (bar > 0) body.style.paddingRight = `${bar}px`;
    return () => {
      root.style.overflow = prev.overflow;
      body.style.paddingRight = prev.pad;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="s-lb"
      aria-label={st("lbDialog", lang)}
      onClose={onClose}
      onKeyDown={(e) => {
        if (!many) return;
        if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
        else if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement).hasAttribute("data-dismiss")) ref.current?.close();
      }}
    >
      <div className="s-lb-stage" data-dismiss="">
        <button type="button" className="s-lb-btn s-lb-x" autoFocus onClick={() => ref.current?.close()} aria-label={st("lbClose", lang)}>
          <Icon d="M6 6l12 12M18 6L6 18" />
        </button>
        {many && (
          <button type="button" className="s-lb-btn s-lb-prev" onClick={() => go(-1)} aria-label={st("lbPrev", lang)}>
            <Icon d="M15 5l-7 7 7 7" />
          </button>
        )}
        <figure className="s-lb-fig">
          <img key={it.id} src={it.url} alt={it.caption} decoding="async" referrerPolicy="no-referrer" />
          <figcaption aria-live="polite">
            {it.caption && <span>{it.caption}</span>}
            {many && <small>{fill(st("lbCount", lang), { n: index + 1, total: items.length })}</small>}
          </figcaption>
        </figure>
        {many && (
          <button type="button" className="s-lb-btn s-lb-next" onClick={() => go(1)} aria-label={st("lbNext", lang)}>
            <Icon d="M9 5l7 7-7 7" />
          </button>
        )}
      </div>
    </dialog>
  );
}
