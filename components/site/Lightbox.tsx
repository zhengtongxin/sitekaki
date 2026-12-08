"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import type { Lang } from "@/lib/types";
import { st } from "@/lib/siteText";

/* eslint-disable @next/next/no-img-element */

export interface GalleryItem { id: string; url: string; caption: string }

/* The dialog is a separate chunk: requested on the first thumbnail activation, and warmed up when a thumbnail is hovered, focused or touched. */
const loadViewer = () => import("./LightboxViewer");
const Viewer = dynamic(loadViewer);

export default function Gallery({ items, lang, inert }: { items: GalleryItem[]; lang: Lang; inert?: boolean }) {
  const [index, setIndex] = useState<number | null>(null);
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [, startTransition] = useTransition();
  const shown = items.filter((i) => i.url);
  const label = (it: GalleryItem, n: number) => it.caption || `${st("photo", lang)} ${n}`;

  return (
    <>
      {items.map((it) => {
        const n = shown.indexOf(it);
        return (
          <figure key={it.id}>
            {!it.url ? (
              <div className="s-ph">{st("photo", lang)}</div>
            ) : inert ? (
              <img src={it.url} alt={it.caption} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
            ) : (
              <button
                type="button"
                className="s-thumb"
                aria-haspopup="dialog"
                onPointerEnter={loadViewer}
                onFocus={loadViewer}
                onTouchStart={loadViewer}
                onClick={(e) => { setOpener(e.currentTarget); startTransition(() => setIndex(n)); }}
              >
                <img src={it.url} alt={label(it, n + 1)} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
              </button>
            )}
            {it.caption && <figcaption>{it.caption}</figcaption>}
          </figure>
        );
      })}
      {!inert && index !== null && shown[index] && (
        <Viewer items={shown} index={index} setIndex={setIndex} onClose={() => { setIndex(null); opener?.focus(); }} lang={lang} />
      )}
    </>
  );
}
