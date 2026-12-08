"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import type { Lang } from "@/lib/types";
import { st } from "@/lib/siteText";

/* eslint-disable @next/next/no-img-element */

const loadViewer = () => import("./LightboxViewer");
const Viewer = dynamic(loadViewer);

/** The payment QR code. Tapping it opens the same photo viewer as the gallery, with this one image. Plain image inside the editor. */
export default function QrZoom({ url, alt, caption, lang, inert }: { url: string; alt: string; caption: string; lang: Lang; inert?: boolean }) {
  const [open, setOpen] = useState(false);
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [, startTransition] = useTransition();
  const img = <img src={url} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" />;
  return (
    <>
      {inert ? (
        img
      ) : (
        <button
          type="button"
          className="s-qr-btn"
          aria-haspopup="dialog"
          onPointerEnter={loadViewer}
          onFocus={loadViewer}
          onTouchStart={loadViewer}
          onClick={(e) => { setOpener(e.currentTarget); startTransition(() => setOpen(true)); }}
        >
          {img}
        </button>
      )}
      {!inert && <span className="s-qr-hint" aria-hidden="true">{st("tapEnlarge", lang)}</span>}
      {!inert && open && (
        <Viewer items={[{ id: "qr", url, caption }]} index={0} setIndex={() => {}} onClose={() => { setOpen(false); opener?.focus(); }} lang={lang} />
      )}
    </>
  );
}
