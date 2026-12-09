"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Lang, pick } from "@/lib/types";
import { liveLabel, liveUrl } from "@/lib/ui";
import { encodeQr, qrPath, qrSvg } from "@/lib/qr";
import { SHARE } from "@/components/builder/strings";
import Icon from "@/components/Icon";
import "@/app/share.css";

/** Share icon (three linked dots), sized like the other line icons. */
export function ShareIcon({ size = 16 }: { size?: number }) {
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
      <path d="M8.6 10.7l6.8-4.4M8.6 13.3l6.8 4.4" />
    </svg>
  );
}

interface Props {
  slug: string;
  host: string;
  /** Site name in the owner's interface language. */
  name: string;
  lang: Lang;
  onClose: () => void;
}

const FOCUSABLE = "button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex='-1'])";

/** Modal with everything an owner needs to get a live site in front of customers: link, WhatsApp, QR code, counter sign. */
export default function SharePanel({ slug, host, name, lang, onClose }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef(onClose);
  const openerRef = useRef<HTMLElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [note, setNote] = useState<"" | "copied" | "failed">("");
  // The panel only mounts after a click, so reading navigator during render is safe.
  const canShare = typeof navigator.share === "function";
  const t = (k: keyof typeof SHARE) => pick(SHARE[k], lang);

  const url = useMemo(() => {
    const u = liveUrl(slug, host);
    return u.startsWith("/") ? window.location.origin + u : u;
  }, [slug, host]);
  const label = liveLabel(slug, host);
  const qr = useMemo(() => {
    try {
      return qrPath(encodeQr(url).matrix, 4);
    } catch {
      return null;
    }
  }, [url]);

  useEffect(() => {
    closeRef.current = onClose;
  });

  // Modal behaviour (same as the publish check): focus moves in and stays in, the page behind does not scroll,
  // Escape closes, and focus returns to the button that opened the panel.
  useEffect(() => {
    const cur = document.activeElement;
    // Kept in a ref: in dev, effects run twice and the second run would see the dialog itself as focused.
    if (cur instanceof HTMLElement && !boxRef.current?.contains(cur) && cur !== document.body) openerRef.current = cur;
    const opener = openerRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    boxRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !boxRef.current) return;
      const items = Array.from(boxRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (!boxRef.current.contains(at) || at === boxRef.current) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && at === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && at === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      clearTimeout(timer.current);
      setTimeout(() => {
        const a = document.activeElement;
        if (opener?.isConnected && (!a || a === document.body)) opener.focus();
      }, 0);
    };
  }, []);

  const flash = (n: "copied" | "failed") => {
    setNote(n);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(""), 2500);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      flash("copied");
    } catch {
      inputRef.current?.select();
      flash("failed");
    }
  };
  const wa = `https://wa.me/?text=${encodeURIComponent(`${name}\n${url}`)}`;
  const nativeShare = () => navigator.share({ title: name, url }).catch(() => {});

  const download = () => {
    // Drawn locally: the SVG is rasterised on a canvas, nothing is fetched.
    const svg = qrSvg(encodeQr(url).matrix, { size: 1024, margin: 4 });
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 1024;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, 1024, 1024);
      c.toBlob((b) => {
        if (!b) return;
        const href = URL.createObjectURL(b);
        const a = document.createElement("a");
        a.href = href;
        a.download = `${slug}-qr.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(href), 1000);
      }, "image/png");
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  };

  const code = qr && (
    <svg viewBox={`0 0 ${qr.box} ${qr.box}`} shapeRendering="crispEdges" role="img" aria-label={`${t("qr")} ${name}`}>
      <rect width={qr.box} height={qr.box} fill="#fff" />
      <path d={qr.d} fill="#000" />
    </svg>
  );

  return createPortal(
    <div className="share-portal" lang={lang === "zh" ? "zh-Hans" : "en"}>
      <div className="pc-back share-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="pc share" role="dialog" aria-modal="true" aria-labelledby="share-title" tabIndex={-1} ref={boxRef}>
          <div className="pc-head">
            <ShareIcon size={18} />
            <h2 id="share-title">{t("title")}</h2>
            <button type="button" className="pc-x" onClick={onClose} aria-label={t("close")}>
              <Icon name="close" size={18} />
            </button>
          </div>
          <div className="share-body">
            <p className="share-intro">{t("intro")}</p>
            <label className="share-cap" htmlFor="share-url">{t("address")}</label>
            <div className="share-copy">
              <input id="share-url" ref={inputRef} readOnly value={url} onFocus={(e) => e.currentTarget.select()} dir="ltr" title={label} />
              <button type="button" className="btn primary" onClick={copy}>
                <Icon name={note === "copied" ? "check" : "copy"} size={16} />{note === "copied" ? t("copied") : t("copy")}
              </button>
            </div>
            <p className={`share-say${note === "failed" ? " bad" : ""}`} role="status" aria-live="polite">
              {note === "copied" ? t("copiedSay") : note === "failed" ? t("copyFailed") : ""}
            </p>
            <div className="share-row">
              <a className="btn" href={wa} target="_blank" rel="noopener noreferrer">
                <Icon name="chat" size={16} />
                <span>{t("whatsapp")}</span>
              </a>
              {canShare && (
                <button type="button" className="btn" onClick={nativeShare}>
                  <ShareIcon /><span>{t("more")}</span>
                </button>
              )}
            </div>
            <div className="share-qr">
              {code ? (
                <>
                  <div className="share-code">{code}</div>
                  <p className="share-name">{name}</p>
                  <div className="share-row">
                    <button type="button" className="btn" onClick={download}>{t("download")}</button>
                    <button type="button" className="btn" onClick={() => window.print()}>{t("print")}</button>
                  </div>
                </>
              ) : (
                <p className="share-say bad">{t("failed")}</p>
              )}
            </div>
          </div>
        </div>
      </div>
      {/* Only visible when printing (see share.css): a clean sheet for the counter. */}
      {code && (
        <div className="share-sheet" aria-hidden="true">
          <h1>{name}</h1>
          <div className="sheet-code">{code}</div>
          <p className="sheet-url">{label}</p>
          <p className="sheet-scan">Scan to visit our site<br /><span lang="zh-Hans">扫码访问我们的网站</span></p>
        </div>
      )}
    </div>,
    document.body,
  );
}

/** Dashboard button: opens the share panel for a live site. */
export function ShareButton({ slug, host, name, lang }: { slug: string; host: string; name: string; lang: Lang }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <ShareIcon />{pick(SHARE.share, lang)}<span className="sr-only"> · {name}</span>
      </button>
      {open && <SharePanel slug={slug} host={host} name={name} lang={lang} onClose={() => setOpen(false)} />}
    </>
  );
}
