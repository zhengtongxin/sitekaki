"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Lang, slugify } from "@/lib/types";
import { ui, UiKey } from "@/lib/ui";

/** "Duplicate" on a dashboard row: a small dialog asking for the copy's name and web address (same rules as CreateSiteForm). */
export default function DuplicateSiteButton({ slug, name, lang, root, prefix }: { slug: string; name: string; lang: Lang; root: string; prefix?: boolean }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiKey | null>(null);

  // Keep the native dialog in step with `open` (showModal traps focus and closes on Esc; the browser returns focus to the button).
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  function show() {
    const n = lang === "zh" ? `${name}（副本）` : `${name} (copy)`;
    setNewName(n.slice(0, 80));
    setNewSlug(`${slug}-copy`.slice(0, 32).replace(/-+$/, ""));
    setTouched(false);
    setError(null);
    setBusy(false);
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: newName, slug: newSlug, copyOf: slug }),
      });
      if (res.ok) {
        const made = await res.json().catch(() => ({}));
        if (made.photos) window.alert(ui("dupPhotos", lang));
        return router.push(`/builder/${newSlug}`);
      }
      const code = (await res.json().catch(() => ({}))).error;
      setError(code === "taken" ? "errTaken" : code === "slug" ? "errSlug" : code === "name" ? "errName" : code === "limit" ? "errLimit" : code === "source" ? "errSource" : "errGeneric");
    } catch {
      setError("errGeneric");
    }
    setBusy(false);
  }

  return (
    <>
      <button type="button" className="btn quiet" onClick={show}>{ui("duplicate", lang)}</button>
      <dialog
        ref={ref}
        className="dup-dialog"
        lang={lang === "zh" ? "zh-Hans" : "en"}
        aria-labelledby={`${id}-t`}
        onClose={() => setOpen(false)}
        onCancel={(e) => busy && e.preventDefault()}
        onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setOpen(false); }}
      >
        {open && (
          <form className="create dup-form" onSubmit={submit}>
            <h2 id={`${id}-t`}>{ui("dupTitle", lang)}</h2>
            <p className="muted">{ui("dupIntro", lang).replace("{x}", name)}</p>
            <label>
              <span>{ui("bizName", lang)}</span>
              <input
                value={newName}
                maxLength={80}
                required
                autoFocus
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (!touched) setNewSlug(slugify(e.target.value));
                }}
              />
            </label>
            <label>
              <span>{ui("address", lang)}</span>
              <div className={`slug-row${prefix ? " prefixed" : ""}`}>
                <input
                  value={newSlug}
                  required
                  maxLength={32}
                  spellCheck={false}
                  autoCapitalize="none"
                  aria-describedby={`${id}-h`}
                  onChange={(e) => {
                    setTouched(true);
                    setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                  }}
                />
                <span>{root}</span>
              </div>
              <small id={`${id}-h`} aria-live="polite">{newSlug && newSlug.length < 3 ? ui("errSlug", lang) : ui("addressHint", lang)}</small>
            </label>
            {error && <p className="form-error" role="alert">{ui(error, lang)}</p>}
            <div className="dup-btns">
              <button type="button" className="btn" disabled={busy} onClick={() => setOpen(false)}>{ui("dupCancel", lang)}</button>
              <button className="btn primary" disabled={busy}>{busy ? ui("dupBusy", lang) : ui("dupGo", lang)}</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
