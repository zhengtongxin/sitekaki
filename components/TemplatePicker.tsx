"use client";

import type { CSSProperties } from "react";
import { TEMPLATE_META, TemplateId } from "@/lib/templates";
import { Lang, pick } from "@/lib/types";
import { ui, uiMixed } from "@/lib/ui";
import "@/app/templates.css";

/**
 * Industry templates as a radio group of cards. Native radio inputs give the
 * arrow-key behaviour and the group semantics; each card's thumbnail is drawn
 * in CSS from the template's colour, font, corner and banner style.
 */
export default function TemplatePicker({ lang, value, onChange, invalid }: { lang: Lang; value: TemplateId | null; onChange: (id: TemplateId) => void; invalid?: boolean }) {
  return (
    <fieldset className="tpl-pick" aria-describedby="tpl-hint" aria-invalid={invalid || undefined}>
      <legend>{ui("tplLegend", lang)}</legend>
      <small id="tpl-hint">{uiMixed("tplHint", lang)}</small>
      <div className="tpl-grid">
        {TEMPLATE_META.map((t) => (
          <label key={t.id} className="tpl-card">
            <input
              type="radio"
              name="sk-template"
              value={t.id}
              checked={value === t.id}
              onChange={() => onChange(t.id)}
              aria-describedby={`tpl-d-${t.id}`}
            />
            <span
              className="tpl-thumb"
              aria-hidden="true"
              data-font={t.theme.font}
              data-radius={t.theme.radius}
              data-hero={t.theme.hero}
              style={{ "--tp": t.theme.primary } as CSSProperties}
            >
              <span className="tpl-hero">
                <span className="tpl-aa">Aa</span>
                <span className="tpl-line" />
                <span className="tpl-btn" />
              </span>
              <span className="tpl-cards">
                <span />
                <span />
                <span />
              </span>
            </span>
            <span className="tpl-text">
              <strong>{pick(t.label, lang)}</strong>
              <small id={`tpl-d-${t.id}`}>
                {pick(t.blurb, lang)}
                {t.id === "freelancer" && <em className="tpl-badge">{ui("tplPersonal", lang)}</em>}
              </small>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
