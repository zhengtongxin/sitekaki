"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MODULES } from "@/lib/blocks";
import { Lang, pick, slugify } from "@/lib/types";
import { ui, uiMixed, UiKey } from "@/lib/ui";
import Icon from "./Icon";
import TemplatePicker from "./TemplatePicker";
import { TemplateId } from "@/lib/templates";

/** How a business site starts: an industry template, the AI builder, or ticking sections. */
type Path = "template" | "ai" | "manual";
const PATHS: { key: Path; label: UiKey; hint: UiKey; icon: string }[] = [
  { key: "template", label: "startTpl", hint: "startTplHint", icon: "layers" },
  { key: "ai", label: "startAiPath", hint: "startAiPathHint", icon: "spark" },
  { key: "manual", label: "startManual", hint: "startManualHint", icon: "services" },
];

/** `root` is the text shown beside the address box; `prefix` puts it before the box instead of after. */
export default function CreateSiteForm({ lang, root, prefix }: { lang: Lang; root: string; prefix?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const [modules, setModules] = useState<string[]>(MODULES.filter((m) => m.on).map((m) => m.key));
  const [about, setAbout] = useState("");
  const [demo, setDemo] = useState(false);
  const [path, setPath] = useState<Path>("template");
  const [tpl, setTpl] = useState<TemplateId | null>(null);
  const [source, setSource] = useState("");
  const [me, setMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiKey | null>(null);
  const manual = path === "manual";
  const fromTpl = !me && !demo && path === "template";
  const useAi = !me && !demo && manual && about.trim().length >= 20;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (fromTpl && !tpl) {
      setError("errTpl");
      document.querySelector<HTMLInputElement>('.tpl-card input')?.focus();
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(me ? (demo ? { name, slug, kind: "personal", template: "demo" } : { name, slug, kind: "personal" }) : demo ? { name, slug, template: "demo" } : fromTpl ? { name, slug, template: tpl } : manual ? { name, slug, modules, about } : { name, slug, modules: [] }),
      });
      if (res.ok) {
        const made = await res.json().catch(() => ({}));
        // The AI builder picks this up when the editor opens and builds the site from it.
        if (!demo && (me || path === "ai") && source.trim().length >= 20) {
          try {
            sessionStorage.setItem(`sk-import:${slug}`, source.trim());
          } catch {}
        }
        return router.push(`/builder/${slug}${made.ai === false ? "?ai=0" : ""}`);
      }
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
      <div className="kind" role="group" aria-label={ui("kindLabel", lang)}>
        <button type="button" aria-pressed={me} onClick={() => setMe(true)}><Icon name="person" size={16} /> <span className="full">{ui("kindMe", lang)}</span><span className="short">{ui("kindMeShort", lang)}</span></button>
        <button type="button" aria-pressed={!me} onClick={() => setMe(false)}><Icon name="shop" size={16} /> <span className="full">{ui("kindBiz", lang)}</span><span className="short">{ui("kindBizShort", lang)}</span></button>
      </div>
      <label>
        <span>{ui(me ? "yourName" : "bizName", lang)}</span>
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
        <small id="slug-hint" aria-live="polite">{slug && slug.length < 3 ? ui("errSlug", lang) : ui("addressHint", lang)}</small>
      </label>
      {!me && !demo && (
        <fieldset className="start-path">
          <legend>{ui("startLabel", lang)}</legend>
          <div className="opts">
            {PATHS.map((p) => (
              <label key={p.key} className="path-opt">
                <input type="radio" name="sk-start" value={p.key} checked={path === p.key} onChange={() => { setPath(p.key); setError(null); }} />
                <Icon name={p.icon} size={17} />
                <span>
                  <strong>{ui(p.label, lang)}</strong>
                  <small>{ui(p.hint, lang)}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {fromTpl && <TemplatePicker lang={lang} value={tpl} onChange={(id) => { setTpl(id); setError(null); }} invalid={error === "errTpl"} />}
      {!demo && (me || path === "ai") && (
        <>
          <p className="start-ai"><Icon name="spark" size={16} /> <span>{ui(me ? "startAiHintMe" : "startAiHint", lang)}</span></p>
          <label className="about-box">
            <span><Icon name="spark" size={15} /> {ui("pasteOpt", lang)}</span>
            <textarea rows={5} maxLength={8000} value={source} onChange={(e) => setSource(e.target.value)} aria-describedby="paste-hint" />
            <small id="paste-hint">{ui(me ? "pasteHintMe" : "pasteHint", lang)}</small>
          </label>
        </>
      )}
      {!me && !demo && manual && (
        <>
          <fieldset>
            <legend>{ui("needs", lang)}</legend>
            <small>{ui("needsHint", lang)}</small>
            <div className="needs">
              {MODULES.map((m) => {
                const on = modules.includes(m.key);
                return (
                  <label key={m.key} className={`need${on ? " on" : ""}`}>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => setModules((cur) => (on ? cur.filter((k) => k !== m.key) : [...cur, m.key]))}
                    />
                    <Icon name={m.icon} size={17} />
                    <span>
                      <strong>{pick(m.label, lang)}</strong>
                      <small>{pick(m.blurb, lang)}</small>
                    </span>
                  </label>
                );
              })}
              <div className="need ai">
                <Icon name="check" size={15} />
                <Icon name="spark" size={17} />
                <span>
                  <strong>{ui("aiAuto", lang)}</strong>
                  <small>{ui("aiAutoHint", lang)}</small>
                </span>
              </div>
            </div>
          </fieldset>
          <label className="about-box">
            <span><Icon name="spark" size={15} /> {ui("aboutOpt", lang)}</span>
            <textarea rows={4} maxLength={2000} value={about} onChange={(e) => setAbout(e.target.value)} aria-describedby="about-hint" />
            <small id="about-hint">{uiMixed("aboutBizHint", lang)}</small>
          </label>
        </>
      )}
      <label className="radio">
        <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
        {ui(me ? "demoInsteadMe" : "demoInstead", lang)}
      </label>
      {error && <p className="form-error" role="alert">{ui(error, lang)}</p>}
      <button className="btn primary" disabled={busy}>{busy ? ui(useAi ? "drafting" : "creating", lang) : ui(fromTpl ? "createTpl" : demo || (!me && manual) ? "create" : "startAi", lang)}</button>
    </form>
  );
}
