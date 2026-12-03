"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lang, slugify } from "@/lib/types";
import { ui, UiKey } from "@/lib/ui";

/** `root` is the text shown beside the address box; `prefix` puts it before the box instead of after. */
export default function CreateSiteForm({ lang, root, prefix }: { lang: Lang; root: string; prefix?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const [template, setTemplate] = useState("starter");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiKey | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, slug, template }),
      });
      if (res.ok) return router.push(`/builder/${slug}`);
      const code = (await res.json().catch(() => ({}))).error;
      setError(code === "taken" ? "errTaken" : code === "slug" ? "errSlug" : code === "name" ? "errName" : code === "limit" ? "errLimit" : "errGeneric");
    } catch {
      setError("errGeneric");
    }
    setBusy(false);
  }

  return (
    <form className="create" onSubmit={submit}>
      <h2>{ui("newSite", lang)}</h2>
      <label>
        <span>{ui("bizName", lang)}</span>
        <input
          value={name}
          maxLength={80}
          required
          onChange={(e) => {
            setName(e.target.value);
            if (!touched) setSlug(slugify(e.target.value));
          }}
        />
      </label>
      <label>
        <span>{ui("address", lang)}</span>
        <div className={`slug-row${prefix ? " prefixed" : ""}`}>
          <input
            value={slug}
            required
            maxLength={32}
            spellCheck={false}
            autoCapitalize="none"
            aria-describedby="slug-hint"
            onChange={(e) => {
              setTouched(true);
              setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
            }}
          />
          <span>{root}</span>
        </div>
        <small id="slug-hint">{ui("addressHint", lang)}</small>
      </label>
      <fieldset>
        <legend>{ui("startWith", lang)}</legend>
        <label className="radio">
          <input type="radio" name="tpl" checked={template === "starter"} onChange={() => setTemplate("starter")} />
          {ui("starter", lang)}
        </label>
        <label className="radio">
          <input type="radio" name="tpl" checked={template === "blank"} onChange={() => setTemplate("blank")} />
          {ui("blank", lang)}
        </label>
        <label className="radio">
          <input type="radio" name="tpl" checked={template === "demo"} onChange={() => setTemplate("demo")} />
          {ui("demoTpl", lang)}
        </label>
      </fieldset>
      {error && <p className="form-error" role="alert">{ui(error, lang)}</p>}
      <button className="btn primary" disabled={busy}>{busy ? ui("creating", lang) : ui("create", lang)}</button>
    </form>
  );
}
