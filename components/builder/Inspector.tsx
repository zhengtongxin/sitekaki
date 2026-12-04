"use client";

import { Field } from "@/lib/blocks";
import { L, Lang, newId, pick } from "@/lib/types";
import { ui } from "@/lib/ui";
import { linkUrl, safeUrl } from "@/lib/validate";
import Icon from "@/components/Icon";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface Props {
  fields: Field[];
  data: Record<string, any>;
  uiLang: Lang;
  onChange: (key: string, value: any) => void;
  idPrefix: string;
}

const asL = (v: any): L => (v && typeof v === "object" ? { en: v.en ?? "", zh: v.zh ?? "" } : { en: String(v ?? ""), zh: String(v ?? "") });

/** Builds the editing form for a component from its field list in lib/blocks.ts. */
export default function FieldsEditor({ fields, data, uiLang, onChange, idPrefix }: Props) {
  return (
    <div className="fields">
      {fields.map((f) => {
        const id = `${idPrefix}-${f.key}`;
        const label = pick(f.label, uiLang);
        const v = data[f.key];

        if (f.kind === "text" || f.kind === "long") {
          const val = asL(v);
          const set = (lang: Lang, s: string) => onChange(f.key, { ...val, [lang]: s });
          return (
            <fieldset className="field pair" key={f.key}>
              <legend>{label}</legend>
              {(["en", "zh"] as Lang[]).map((lang) => (
                <label key={lang} className="pair-row">
                  <span className="tag" aria-hidden="true">{lang === "en" ? "EN" : "中"}</span>
                  <span className="sr-only">{label} ({ui(lang === "en" ? "english" : "chinese", uiLang)})</span>
                  {f.kind === "long" ? (
                    <textarea rows={3} maxLength={6000} value={val[lang]} lang={lang === "zh" ? "zh-Hans" : "en"} onChange={(e) => set(lang, e.target.value)} />
                  ) : (
                    <input maxLength={500} value={val[lang]} lang={lang === "zh" ? "zh-Hans" : "en"} onChange={(e) => set(lang, e.target.value)} />
                  )}
                </label>
              ))}
            </fieldset>
          );
        }

        if (f.kind === "plain") {
          const text = String(v ?? "");
          const bad = !!f.format && text.trim() !== "" && (f.format === "image" ? !/^(https:\/\/|\/(?!\/))/i.test(safeUrl(text)) : linkUrl(text) === "");
          const goodImage = f.format === "image" && text.trim() !== "" && !bad;
          const errId = `${id}-error`;
          return (
            <div className="field" key={f.key}>
              <label htmlFor={id}>{label}</label>
              <input
                id={id}
                maxLength={600}
                value={text}
                {...(f.format ? { type: "url", inputMode: "url" as const } : {})}
                aria-invalid={bad || undefined}
                aria-describedby={bad ? errId : undefined}
                onChange={(e) => onChange(f.key, e.target.value)}
              />
              {bad && (
                <small id={errId} className="form-error" role="alert">
                  {uiLang === "zh"
                    ? f.format === "image" ? "请填写以 https:// 开头的图片链接。" : "请填写有效的网址、电邮或电话链接。"
                    : f.format === "image" ? "Enter an image link starting with https://." : "Enter a valid web address, email or phone link."}
                </small>
              )}
              {goodImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={safeUrl(text)} alt="" loading="lazy" width={48} height={48} style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 6 }} />
              )}
              {f.hint && <small>{pick(f.hint, uiLang)}</small>}
            </div>
          );
        }

        if (f.kind === "toggle") {
          return (
            <label className="field check" key={f.key}>
              <input type="checkbox" checked={!!v} onChange={(e) => onChange(f.key, e.target.checked)} />
              {label}
            </label>
          );
        }

        if (f.kind === "rating") {
          return (
            <div className="field" key={f.key}>
              <label htmlFor={id}>{label}</label>
              <select id={id} value={Number(v) || 5} onChange={(e) => onChange(f.key, Number(e.target.value))}>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{"★".repeat(n)}</option>
                ))}
              </select>
            </div>
          );
        }

        // list of repeating items (services, people, reviews, photos…)
        const items: any[] = Array.isArray(v) ? v : [];
        const setItems = (next: any[]) => onChange(f.key, next);
        const move = (i: number, d: number) => {
          const next = [...items];
          const [it] = next.splice(i, 1);
          next.splice(i + d, 0, it);
          setItems(next);
        };
        return (
          <div className="field list" key={f.key}>
            <p className="list-title">{label}</p>
            {items.map((it, i) => {
              const first = f.fields![0];
              const heading = pick(it[first.key], uiLang) || `${pick(f.itemLabel!, uiLang)} ${i + 1}`;
              return (
                <details className="item" key={it.id ?? i}>
                  <summary>
                    <span className="item-name">{heading}</span>
                    <span className="item-tools">
                      <button type="button" title={ui("moveUp", uiLang)} aria-label={ui("moveUp", uiLang)} disabled={i === 0} onClick={(e) => { e.preventDefault(); move(i, -1); }}><Icon name="up" size={14} /></button>
                      <button type="button" title={ui("moveDown", uiLang)} aria-label={ui("moveDown", uiLang)} disabled={i === items.length - 1} onClick={(e) => { e.preventDefault(); move(i, 1); }}><Icon name="down" size={14} /></button>
                      <button type="button" title={ui("remove", uiLang)} aria-label={ui("remove", uiLang)} onClick={(e) => { e.preventDefault(); setItems(items.filter((_, j) => j !== i)); }}><Icon name="close" size={14} /></button>
                    </span>
                  </summary>
                  <FieldsEditor
                    fields={f.fields!}
                    data={it}
                    uiLang={uiLang}
                    idPrefix={`${id}-${it.id ?? i}`}
                    onChange={(k, val) => setItems(items.map((x, j) => (j === i ? { ...x, [k]: val } : x)))}
                  />
                </details>
              );
            })}
            <button type="button" className="btn small" disabled={items.length >= 60} onClick={() => setItems([...items, { id: newId(), ...f.newItem!() }])}>
              + {ui("add", uiLang)} {pick(f.itemLabel!, uiLang)}
            </button>
          </div>
        );
      })}
    </div>
  );
}
