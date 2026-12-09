"use client";

import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Lang, Theme, ThemeFont, ThemeHero, ThemeRadius } from "@/lib/types";
import { contrast, readableOn } from "@/components/site/Blocks";
import "@/app/stylepicker.css";

type L = { en: string; zh: string };

const T = {
  colour: { en: "Brand colour", zh: "品牌颜色" },
  custom: { en: "Custom colour", zh: "自定义颜色" },
  light: {
    en: "This colour is too light for white text. Buttons on your site will use dark text so they stay readable.",
    zh: "此颜色太浅，白色文字看不清。网站按钮将改用深色文字，以保证清晰可读。",
  },
  font: { en: "Font", zh: "字体" },
  radius: { en: "Corners", zh: "圆角" },
  hero: { en: "Welcome banner", zh: "首页横幅" },
} satisfies Record<string, L>;

const PRESETS: { hex: string; name: L }[] = [
  { hex: "#0f766e", name: { en: "Teal", zh: "青绿" } },
  { hex: "#2563eb", name: { en: "Blue", zh: "蓝色" } },
  { hex: "#4f46e5", name: { en: "Indigo", zh: "靛蓝" } },
  { hex: "#7c3aed", name: { en: "Violet", zh: "紫色" } },
  { hex: "#be123c", name: { en: "Rose", zh: "玫红" } },
  { hex: "#c2410c", name: { en: "Orange", zh: "橙色" } },
  { hex: "#15803d", name: { en: "Green", zh: "绿色" } },
  { hex: "#334155", name: { en: "Slate", zh: "石板灰" } },
];

const FONTS: { v: ThemeFont; name: L }[] = [
  { v: "sans", name: { en: "Clean", zh: "简洁黑体" } },
  { v: "serif", name: { en: "Classic", zh: "经典宋体" } },
  { v: "rounded", name: { en: "Friendly", zh: "亲和圆体" } },
];
const RADII: { v: ThemeRadius; name: L }[] = [
  { v: "sharp", name: { en: "Sharp", zh: "直角" } },
  { v: "soft", name: { en: "Soft", zh: "柔和" } },
  { v: "round", name: { en: "Round", zh: "圆润" } },
];
const HEROES: { v: ThemeHero; name: L }[] = [
  { v: "wash", name: { en: "Soft tint", zh: "柔和渐变" } },
  { v: "solid", name: { en: "Bold colour", zh: "纯色" } },
  { v: "plain", name: { en: "Plain", zh: "素净" } },
];

/** Radio-style button group with roving focus and arrow keys (WAI-ARIA radio group pattern). */
function Choice<V extends string>({
  id, label, value, options, onChange, uiLang, preview,
}: {
  id: string;
  label: string;
  value: V;
  options: { v: V; name: L }[];
  onChange: (v: V) => void;
  uiLang: Lang;
  preview: (v: V) => ReactNode;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idx = Math.max(0, options.findIndex((o) => o.v === value));
  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    let next = step === undefined ? -1 : (idx + step + options.length) % options.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = options.length - 1;
    if (next < 0) return;
    e.preventDefault();
    onChange(options[next].v);
    refs.current[next]?.focus();
  };
  return (
    <div className="field">
      <span className="stp-label" id={id}>{label}</span>
      <div className="stp-group" role="radiogroup" aria-labelledby={id} onKeyDown={onKey}>
        {options.map((o, i) => (
          <button
            key={o.v}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={i === idx}
            tabIndex={i === idx ? 0 : -1}
            className="stp-opt"
            onClick={() => onChange(o.v)}
          >
            <span className="stp-prev" aria-hidden="true">{preview(o.v)}</span>
            <span className="stp-name">{o.name[uiLang]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function StylePicker({ theme, uiLang, onChange }: { theme: Theme; uiLang: Lang; onChange: (patch: Partial<Theme>) => void }) {
  const primary = theme.primary;
  const tooLight = contrast(primary, "#ffffff") < 4.5;
  const on = readableOn(primary);
  return (
    <div className="stp" style={{ "--stp-primary": primary, "--stp-on": on } as CSSProperties}>
      <div className="field">
        <span className="stp-label" id="stp-colour">{T.colour[uiLang]}</span>
        <div className="stp-swatches" role="group" aria-labelledby="stp-colour">
          {PRESETS.map((p) => (
            <button
              key={p.hex}
              type="button"
              className="stp-swatch"
              style={{ background: p.hex, color: readableOn(p.hex) }}
              aria-pressed={primary.toLowerCase() === p.hex}
              aria-label={p.name[uiLang]}
              title={p.name[uiLang]}
              onClick={() => onChange({ primary: p.hex })}
            />
          ))}
          <label className="stp-custom" title={T.custom[uiLang]}>
            <input id="site-colour" type="color" value={primary} onChange={(e) => onChange({ primary: e.target.value })} aria-label={T.custom[uiLang]} />
            <span>{T.custom[uiLang]}</span>
          </label>
        </div>
        <div className="stp-btn-demo" aria-hidden="true">
          <span style={{ background: primary, color: on }}>{uiLang === "zh" ? "联系我们" : "Contact us"}</span>
          <code>{primary}</code>
        </div>
        {tooLight && <small className="stp-warn" role="status">{T.light[uiLang]}</small>}
      </div>

      <Choice
        id="stp-font" label={T.font[uiLang]} uiLang={uiLang} value={theme.font ?? "sans"} options={FONTS}
        onChange={(font) => onChange({ font })}
        preview={(v) => <span className={`stp-font stp-font-${v}`}>Aa 字</span>}
      />
      <Choice
        id="stp-radius" label={T.radius[uiLang]} uiLang={uiLang} value={theme.radius ?? "soft"} options={RADII}
        onChange={(radius) => onChange({ radius })}
        preview={(v) => <span className={`stp-corner stp-corner-${v}`} />}
      />
      <Choice
        id="stp-hero" label={T.hero[uiLang]} uiLang={uiLang} value={theme.hero ?? "wash"} options={HEROES}
        onChange={(hero) => onChange({ hero })}
        preview={(v) => (
          <span className={`stp-hero stp-hero-${v}`}>
            <i /><i /><b />
          </span>
        )}
      />
    </div>
  );
}
