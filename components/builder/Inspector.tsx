"use client";

import { useEffect, useRef, useState } from "react";
import { Field } from "@/lib/blocks";
import { L, Lang, newId, pick } from "@/lib/types";
import { ui } from "@/lib/ui";
import { linkUrl, safeUrl } from "@/lib/validate";
import Icon from "@/components/Icon";
import "@/app/inspector.css";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface Props {
  fields: Field[];
  data: Record<string, any>;
  uiLang: Lang;
  onChange: (key: string, value: any) => void;
  idPrefix: string;
}

const asL = (v: any): L => (v && typeof v === "object" ? { en: v.en ?? "", zh: v.zh ?? "" } : { en: String(v ?? ""), zh: String(v ?? "") });

const T = {
  missing: { en: "Missing", zh: "缺少" },
  chars: { en: "characters", zh: "字" },
  item: { en: "Item", zh: "项目" },
  expand: { en: "Expand", zh: "展开" },
  collapse: { en: "Collapse", zh: "收起" },
};
const t = (k: keyof typeof T, l: Lang) => T[k][l];
const LANG_LABEL: Record<Lang, string> = { en: "EN", zh: "中文" };

/** One-line summary: first non-empty text field, in the UI language (falls back to the other). */
function summary(fields: Field[], it: any, uiLang: Lang): string {
  for (const f of fields) {
    if (f.kind !== "text" && f.kind !== "long") continue;
    const v = asL(it?.[f.key]);
    const s = (v[uiLang] || v[uiLang === "en" ? "zh" : "en"]).trim();
    if (s) return s;
  }
  return "";
}

function Counter({ len, max, uiLang }: { len: number; max: number; uiLang: Lang }) {
  if (len < max * 0.8) return null;
  const full = len >= max;
  return (
    <span className={`ins-count${full ? " full" : ""}`} role={full ? "status" : undefined}>
      {len} / {max} {t("chars", uiLang)}
    </span>
  );
}

type Focus = { id: string; kind: "first" | "toggle" | "up" | "down" | "add" };

function ListField({ f, label, items, uiLang, id, setItems }: { f: Field; label: string; items: any[]; uiLang: Lang; id: string; setItems: (n: any[]) => void }) {
  const keyOf = (it: any, i: number) => String(it?.id ?? i);
  const [open, setOpen] = useState<Set<string>>(() => new Set(items.length > 3 ? [] : items.map(keyOf)));
  const root = useRef<HTMLDivElement>(null);
  const pending = useRef<Focus | null>(null);
  const itemLabel = pick(f.itemLabel!, uiLang);

  useEffect(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    const el = root.current;
    if (!el) return;
    const q = (sel: string) => el.querySelector<HTMLElement>(sel);
    if (p.kind === "add") return void q("[data-add]")?.focus();
    const row = q(`[data-row="${CSS.escape(p.id)}"]`);
    if (!row) return;
    let target: HTMLElement | null = null;
    if (p.kind === "first") target = row.querySelector<HTMLElement>("[data-body] input:not([type=checkbox]), [data-body] textarea, [data-body] select");
    else if (p.kind === "toggle") target = row.querySelector<HTMLElement>("[data-toggle]");
    else {
      const a = row.querySelector<HTMLButtonElement>(`[data-act="${p.kind}"]`);
      const b = row.querySelector<HTMLButtonElement>(`[data-act="${p.kind === "up" ? "down" : "up"}"]`);
      target = a && !a.disabled ? a : b && !b.disabled ? b : row.querySelector<HTMLElement>("[data-toggle]");
    }
    target?.focus();
  });

  const toggle = (k: string) => setOpen((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const move = (i: number, d: number) => {
    const next = [...items];
    const [it] = next.splice(i, 1);
    next.splice(i + d, 0, it);
    pending.current = { id: keyOf(it, i), kind: d < 0 ? "up" : "down" };
    setItems(next);
  };
  const remove = (i: number) => {
    const rest = items.filter((_, j) => j !== i);
    const nb = items[i + 1] ?? items[i - 1];
    pending.current = nb ? { id: keyOf(nb, items[i + 1] ? i + 1 : i - 1), kind: "toggle" } : { id: "", kind: "add" };
    setItems(rest);
  };
  const add = () => {
    const it = { id: newId(), ...f.newItem!() };
    setOpen((o) => new Set(o).add(String(it.id)));
    pending.current = { id: String(it.id), kind: "first" };
    setItems([...items, it]);
  };

  return (
    <div className="field list" ref={root}>
      <p className="list-title">{label}</p>
      {items.map((it, i) => {
        const k = keyOf(it, i);
        const isOpen = open.has(k);
        const name = summary(f.fields!, it, uiLang) || `${itemLabel || t("item", uiLang)} ${i + 1}`;
        const bodyId = `${id}-${k}-body`;
        return (
          <div className="item ins-item" data-row={k} data-open={isOpen || undefined} key={k}>
            <div className="ins-item-head">
              <button type="button" className="ins-toggle" data-toggle aria-expanded={isOpen} aria-controls={bodyId} title={t(isOpen ? "collapse" : "expand", uiLang)} onClick={() => toggle(k)}>
                <Icon name="back" size={14} />
                <span className="item-name">{name}</span>
              </button>
              <span className="item-tools">
                <button type="button" data-act="up" title={ui("moveUp", uiLang)} aria-label={`${ui("moveUp", uiLang)}: ${name}`} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" size={14} /></button>
                <button type="button" data-act="down" title={ui("moveDown", uiLang)} aria-label={`${ui("moveDown", uiLang)}: ${name}`} disabled={i === items.length - 1} onClick={() => move(i, 1)}><Icon name="down" size={14} /></button>
                <button type="button" title={ui("remove", uiLang)} aria-label={`${ui("remove", uiLang)}: ${name}`} onClick={() => remove(i)}><Icon name="close" size={14} /></button>
              </span>
            </div>
            <div id={bodyId} data-body hidden={!isOpen} className="ins-item-body">
              <FieldsEditor
                fields={f.fields!}
                data={it}
                uiLang={uiLang}
                idPrefix={`${id}-${k}`}
                onChange={(kk, val) => setItems(items.map((x, j) => (j === i ? { ...x, [kk]: val } : x)))}
              />
            </div>
          </div>
        );
      })}
      <button type="button" data-add className="btn small" disabled={items.length >= 60} onClick={add}>
        + {ui("add", uiLang)} {itemLabel}
      </button>
    </div>
  );
}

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
          const max = f.kind === "long" ? 6000 : 500;
          return (
            <fieldset className="field pair ins-pair" key={f.key}>
              <legend>{label}</legend>
              {(["en", "zh"] as Lang[]).map((lang) => {
                const other: Lang = lang === "en" ? "zh" : "en";
                const missing = !val[lang].trim() && !!val[other].trim();
                const inId = `${id}-${lang}`;
                const common = {
                  id: inId,
                  maxLength: max,
                  value: val[lang],
                  lang: lang === "zh" ? "zh-Hans" : "en",
                  "aria-label": `${label} — ${LANG_LABEL[lang]}`,
                  "aria-describedby": missing ? `${inId}-miss` : undefined,
                  onChange: (e: { target: { value: string } }) => set(lang, e.target.value),
                };
                return (
                  <div key={lang} className={`pair-row${missing ? " is-missing" : ""}`}>
                    <span className="tag" aria-hidden="true">{LANG_LABEL[lang]}</span>
                    <div className="ins-input">
                      {f.kind === "long" ? <textarea rows={3} {...common} /> : <input {...common} />}
                      {missing && <span id={`${inId}-miss`} className="ins-missing">{t("missing", uiLang)}</span>}
                      <Counter len={val[lang].length} max={max} uiLang={uiLang} />
                    </div>
                  </div>
                );
              })}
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
              <Counter len={text.length} max={600} uiLang={uiLang} />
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
                  <option key={n} value={n}>{`${"★".repeat(n)} ${n} ${ui("stars", uiLang)}`}</option>
                ))}
              </select>
            </div>
          );
        }

        // list of repeating items (services, people, reviews, photos…)
        const items: any[] = Array.isArray(v) ? v : [];
        return <ListField key={f.key} f={f} label={label} items={items} uiLang={uiLang} id={id} setItems={(n) => onChange(f.key, n)} />;
      })}
    </div>
  );
}
