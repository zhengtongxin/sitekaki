"use client";

import { createContext, useContext, useId, useRef, useState } from "react";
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
  editorInUse,
  StoredPhoto,
  uploadError,
  UploadError,
} from "@/lib/images";
import { IMG, UPLOAD_ERR } from "./strings";
import "@/app/imagefield.css";

/** What the editor gives the photo picker; absent (null) outside the editor, e.g. in tests. */
export interface PhotoPickerApi {
  /** Saves pending edits now; resolves when the save settles (whatever its result). */
  flush: () => Promise<unknown>;
  /** The live doc and every undo/redo snapshot. */
  docs: () => readonly unknown[];
}
export const PhotoPicker = createContext<PhotoPickerApi | null>(null);

interface Props {
  /** Slug of the site being edited; photos are stored under it. */
  slug: string;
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

/** An image field: upload a photo (drop, pick or camera) or paste a link. The value stays a plain URL string. */
export default function ImageField({ slug, id, label, hint, value, uiLang, onChange }: Props) {
  const T = (k: keyof typeof IMG) => IMG[k][uiLang];
  const uid = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadBtn = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [err, setErr] = useState<UploadError | null>(null);
  const [say, setSay] = useState("");
  const [drag, setDrag] = useState(false);
  const [linkOpen, setLinkOpen] = useState(() => value.trim() !== "" && !/\/storage\/v1\/object\/public\//.test(value));

  const [libOpen, setLibOpen] = useState(false);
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
    if (e === "quota") setLibOpen(true);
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
      <Library slug={slug} open={libOpen} setOpen={setLibOpen} value={value} uiLang={uiLang} disabled={busy} onPick={(u) => { onChange(u); setErr(null); setSay(T("done")); }} onSay={setSay} />
      {hint && <small>{hint}</small>}
    </div>
  );
}

type Lib =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; off: boolean }
  | { kind: "ok"; images: StoredPhoto[]; max: number };

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/** The site's stored photos: reuse one without uploading again, or delete one nothing uses. */
function Library({ slug, open, setOpen, value, uiLang, disabled, onPick, onSay }: {
  slug: string;
  open: boolean;
  setOpen: (o: boolean) => void;
  value: string;
  uiLang: Lang;
  disabled: boolean;
  onPick: (url: string) => void;
  onSay: (s: string) => void;
}) {
  const T = (k: keyof typeof IMG) => IMG[k][uiLang];
  const [lib, setLib] = useState<Lib>({ kind: "idle" });
  const [ask, setAsk] = useState<string | null>(null);
  const base = `/api/sites/${encodeURIComponent(slug)}/images`;

  const api = useContext(PhotoPicker);
  // Photos the editor still references but the server may not know about yet: the live doc
  // (autosave may be pending) and every undo/redo step (Ctrl+Z would bring the URL back).
  const editorPaths = () => editorInUse(api?.docs() ?? [], slug);
  const flush = async () => {
    try {
      await api?.flush();
    } catch {
      // A failed save still leaves the editor's own list to protect the photo.
    }
  };

  async function load() {
    setLib({ kind: "loading" });
    setAsk(null);
    await flush();
    try {
      const r = await fetch(base, { cache: "no-store" });
      const b = await r.json().catch(() => null);
      if (r.ok && b && Array.isArray(b.images)) return setLib({ kind: "ok", images: b.images, max: Number(b.max) || 60 });
      setLib({ kind: "error", off: b?.error === "storage_off" });
    } catch {
      setLib({ kind: "error", off: false });
    }
  }

  async function del(p: StoredPhoto) {
    setAsk(null);
    await flush();
    try {
      // `inUse` is advisory (see the route): it keeps the owner's own undo history working.
      const r = await fetch(base, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: p.path, inUse: editorPaths() }) });
      if (r.ok || r.status === 404) {
        setLib((l) => (l.kind === "ok" ? { ...l, images: l.images.filter((x) => x.path !== p.path) } : l));
        return onSay(T("delDone"));
      }
      onSay(r.status === 409 ? T("delBusy") : T("delFailed"));
      if (r.status === 409) void load();
    } catch {
      onSay(T("delFailed"));
    }
  }

  const images = lib.kind === "ok" ? lib.images : [];
  const local = open && lib.kind === "ok" ? new Set(editorPaths()) : new Set<string>();
  const isUsed = (p: StoredPhoto) => p.used || local.has(p.path);
  const atLimit = lib.kind === "ok" && images.length >= lib.max;

  return (
    <details
      className="imgf-lib"
      open={open}
      data-full={atLimit || undefined}
      onToggle={(e) => {
        const o = e.currentTarget.open;
        setOpen(o);
        if (o) void load();
      }}
    >
      <summary>{T("library")}</summary>
      {open && (
        <div className="imgf-lib-body">
          {lib.kind === "loading" && <p className="imgf-sub" role="status">{T("libLoading")}</p>}
          {lib.kind === "error" && (
            <p className="imgf-sub" role="alert">
              {lib.off ? T("libOff") : T("libFailed")}{" "}
              {!lib.off && <button type="button" className="btn quiet small" onClick={() => void load()}>{T("retry")}</button>}
            </p>
          )}
          {lib.kind === "ok" && (
            <>
              <p className="imgf-count">{fill(T("libCount"), { n: images.length, max: lib.max })}</p>
              {atLimit && <p className="imgf-full" role="status">{fill(T("libFull"), { max: lib.max })}</p>}
              {images.length === 0 && <p className="imgf-sub">{T("libEmpty")}</p>}
              <ul className="imgf-grid">
                {images.map((p, i) => {
                  const here = p.url === value;
                  const inUse = isUsed(p) || here;
                  const n = fill(T("photoN"), { n: i + 1 });
                  return (
                    <li key={p.path} className="imgf-cell" data-here={here || undefined}>
                      <button type="button" className="imgf-use" disabled={disabled} aria-label={`${T("use")}: ${n}`} aria-pressed={here} onClick={() => onPick(p.url)}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt="" loading="lazy" decoding="async" width={88} height={88} />
                      </button>
                      {here && <span className="imgf-tag" data-here>{T("current")}</span>}
                      {inUse ? (
                        here ? null : (
                          <span className="imgf-tag" title={T("inUseWhy")} tabIndex={0} aria-label={`${T("inUse")}. ${T("inUseWhy")}`}>{T("inUse")}</span>
                        )
                      ) : ask === p.path ? (
                        <span className="imgf-ask" role="group" aria-label={T("delAsk")}>
                          <button type="button" className="btn small imgf-danger" onClick={() => void del(p)}>{T("delYes")}</button>
                          <button type="button" className="btn quiet small" onClick={() => setAsk(null)}>{T("delNo")}</button>
                        </span>
                      ) : (
                        <button type="button" className="btn quiet small imgf-del" aria-label={`${T("delLabel")}: ${n}`} onClick={() => setAsk(p.path)}>{T("del")}</button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {images.some((p) => isUsed(p) || p.url === value) && <p className="imgf-sub">{T("inUseWhy")}</p>}
            </>
          )}
        </div>
      )}
    </details>
  );
}
