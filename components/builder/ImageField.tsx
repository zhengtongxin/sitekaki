"use client";

import { useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Lang } from "@/lib/types";
import { safeUrl } from "@/lib/validate";
import {
  fitWithin,
  IMAGE_ACCEPT,
  IMAGE_TYPES,
  ImageType,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_SIDE,
  SKIP_DOWNSCALE_BYTES,
  slugFromPath,
  uploadError,
  UploadError,
} from "@/lib/images";
import { IMG, UPLOAD_ERR } from "./strings";
import "@/app/imagefield.css";

interface Props {
  id: string;
  label: string;
  hint?: string;
  value: string;
  uiLang: Lang;
  onChange: (v: string) => void;
}

type Phase = { kind: "idle" } | { kind: "prep" } | { kind: "up"; pct: number | null };

const isAllowed = (t: string): t is ImageType => (IMAGE_TYPES as readonly string[]).includes(t);
const goodLink = (s: string) => /^(https:\/\/|\/(?!\/))/i.test(safeUrl(s));

/**
 * Shrinks a phone photo to MAX_IMAGE_SIDE and re-encodes it, which also drops
 * EXIF data such as GPS position. Returns the original when the browser
 * cannot decode it or the result would not be smaller.
 */
async function downscale(file: File): Promise<Blob> {
  if (isAllowed(file.type) && file.size <= SKIP_DOWNSCALE_BYTES) return file;
  if (typeof createImageBitmap !== "function") return file;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  try {
    const { w, h } = fitWithin(bmp.width, bmp.height, MAX_IMAGE_SIDE);
    if (!w) return file;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h);
    // PNGs may be logos with transparency: keep alpha with WebP. Photos become JPEG.
    const want = file.type === "image/png" ? "image/webp" : "image/jpeg";
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, want, 0.82));
    if (!out || !isAllowed(out.type)) return file;
    return isAllowed(file.type) && out.size >= file.size ? file : out;
  } finally {
    bmp.close();
  }
}

function send(url: string, body: Blob, onPct: (p: number | null) => void): Promise<{ status: number; body: unknown }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => onPct(e.lengthComputable ? Math.round((e.loaded / e.total) * 100) : null);
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.response });
    xhr.onerror = () => resolve({ status: 0, body: null });
    const fd = new FormData();
    fd.append("file", body, `photo.${body.type.split("/")[1] ?? "jpg"}`);
    xhr.send(fd);
  });
}

/** The slug of the site being edited: from /builder/<slug>, or (preview pages) the editor's own enquiries link. */
function editingSlug(pathSlug: string | null): string | null {
  if (pathSlug) return pathSlug;
  const a = document.querySelector<HTMLAnchorElement>('a[href^="/builder/"][href$="/enquiries"]');
  return slugFromPath(a?.getAttribute("href"));
}

/** An image field: upload a photo (drop, pick or camera) or paste a link. The value stays a plain URL string. */
export default function ImageField({ id, label, hint, value, uiLang, onChange }: Props) {
  const T = (k: keyof typeof IMG) => IMG[k][uiLang];
  const pathSlug = slugFromPath(usePathname());
  const uid = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadBtn = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [err, setErr] = useState<UploadError | null>(null);
  const [say, setSay] = useState("");
  const [drag, setDrag] = useState(false);
  const [linkOpen, setLinkOpen] = useState(() => value.trim() !== "" && !/\/storage\/v1\/object\/public\//.test(value));

  const text = value;
  const bad = text.trim() !== "" && !goodLink(text);
  const preview = text.trim() !== "" && !bad ? safeUrl(text) : "";
  const busy = phase.kind !== "idle";
  const errId = `${uid}-err`;
  const linkErrId = `${id}-error`;
  const hintId = `${uid}-hint`;

  const fail = (e: UploadError) => {
    setErr(e);
    setPhase({ kind: "idle" });
    if (e === "storage_off") setLinkOpen(true);
  };

  async function take(file: File | undefined) {
    if (!file || busy) return;
    setErr(null);
    setSay("");
    if (!file.type.startsWith("image/")) return fail("type");
    setPhase({ kind: "prep" });
    const blob = await downscale(file);
    if (!isAllowed(blob.type)) return fail("type");
    if (blob.size > MAX_IMAGE_BYTES) return fail("too_large");
    const slug = editingSlug(pathSlug);
    if (!slug) return fail("failed");
    setPhase({ kind: "up", pct: 0 });
    const res = await send(`/api/sites/${encodeURIComponent(slug)}/images`, blob, (pct) => setPhase({ kind: "up", pct }));
    const url = res.body && typeof res.body === "object" ? (res.body as { url?: unknown }).url : undefined;
    if (res.status >= 200 && res.status < 300 && typeof url === "string" && goodLink(url)) {
      onChange(url);
      setPhase({ kind: "idle" });
      setSay(T("done"));
      return;
    }
    fail(uploadError(res.status, res.body));
  }

  const remove = () => {
    onChange("");
    setErr(null);
    setSay(T("removed"));
    uploadBtn.current?.focus();
  };

  const status = phase.kind === "prep" ? T("preparing") : phase.kind === "up" ? `${T("uploading")}${phase.pct != null ? ` ${phase.pct}%` : ""}` : "";

  return (
    <div className="field imgf" data-drag={drag || undefined} data-busy={busy || undefined}>
      <span className="imgf-label" id={`${uid}-label`}>{label}</span>
      <div
        className="imgf-drop"
        onDragOver={(e) => {
          if (!Array.from(e.dataTransfer.types).includes("Files")) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          if (!drag) setDrag(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false);
        }}
        onDrop={(e) => {
          if (!Array.from(e.dataTransfer.types).includes("Files")) return;
          e.preventDefault();
          setDrag(false);
          void take(e.dataTransfer.files[0]);
        }}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="imgf-thumb" src={preview} alt={T("preview")} loading="lazy" width={64} height={64} />
        ) : (
          <span className="imgf-thumb imgf-empty" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15.5 9.5h.01" /></svg>
          </span>
        )}
        <div className="imgf-main">
          <button
            ref={uploadBtn}
            type="button"
            className="btn small imgf-pick"
            aria-describedby={`${uid}-label${err ? ` ${errId}` : ""}`}
            aria-busy={busy || undefined}
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            {busy ? <span className="imgf-spin" aria-hidden="true" /> : null}
            {preview ? T("replace") : T("upload")}
          </button>
          <span className="imgf-sub" id={hintId}>{drag ? T("dropNow") : status || T("drop")}</span>
          {phase.kind === "up" && (
            <progress className="imgf-bar" max={100} value={phase.pct ?? undefined} aria-label={T("uploading")} />
          )}
        </div>
        {preview && !busy && (
          <button type="button" className="btn quiet small imgf-remove" aria-label={`${T("removeLabel")}: ${label}`} onClick={remove}>
            {T("remove")}
          </button>
        )}
        <input
          ref={fileRef}
          className="imgf-file"
          type="file"
          accept={IMAGE_ACCEPT}
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            void take(f);
          }}
        />
      </div>
      {err && (
        <p id={errId} className="imgf-err" role="alert">
          <span>{UPLOAD_ERR[err][uiLang]}</span>
          <button type="button" className="imgf-x" aria-label={T("dismiss")} title={T("dismiss")} onClick={() => setErr(null)}>×</button>
        </p>
      )}
      <span className="sr-only" role="status" aria-live="polite">{say}</span>
      <details className="imgf-link" open={linkOpen} onToggle={(e) => setLinkOpen(e.currentTarget.open)}>
        <summary>{T("pasteLink")}</summary>
        <label htmlFor={id} className="sr-only">{`${label} — ${T("linkLabel")}`}</label>
        <input
          id={id}
          maxLength={600}
          value={text}
          type="url"
          inputMode="url"
          placeholder="https://"
          aria-invalid={bad || undefined}
          aria-describedby={bad ? linkErrId : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        {bad && (
          <small id={linkErrId} className="form-error" role="alert">{T("badLink")}</small>
        )}
      </details>
      {hint && <small>{hint}</small>}
    </div>
  );
}
