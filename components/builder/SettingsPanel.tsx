"use client";

import { Dispatch, SetStateAction } from "react";
import { Lang, SiteDoc } from "@/lib/types";
import { ui } from "@/lib/ui";
import FieldsEditor from "./Inspector";
import StylePicker from "./StylePicker";

interface Props {
  slug: string;
  uiLang: Lang;
  phone: boolean;
  doc: SiteDoc;
  setDoc: Dispatch<SetStateAction<SiteDoc>>;
  live: boolean;
  publishing: boolean;
  onUnpublish: () => void;
}

/** Site settings: name, style, dark mode, WhatsApp, demo banner, unpublish. A region (not a tab) on phones. */
export default function SettingsPanel({ slug, uiLang, phone, doc, setDoc, live, publishing, onUnpublish }: Props) {
  return (
    <div
      className="bld-tabpanel"
      id="bld-panel-edit"
      {...(phone ? { role: "region", "aria-labelledby": "bld-settings-h" } : { role: "tabpanel", "aria-labelledby": "bld-tab-edit" })}
    >
      <h2 id="bld-settings-h" className={phone ? undefined : "sr-only"}>{ui("siteSettings", uiLang)}</h2>
      <p className="hint">{ui("siteSettingsHint", uiLang)}</p>
      <div className="fields">
        <FieldsEditor
          slug={slug}
          idPrefix="site"
          uiLang={uiLang}
          fields={[{ key: "name", kind: "text", label: { en: ui("bizName", "en"), zh: ui("bizName", "zh") } }]}
          data={doc}
          onChange={(_, v) => setDoc((d) => ({ ...d, name: { en: String(v.en).slice(0, 80), zh: String(v.zh).slice(0, 80) } }))}
        />
        <StylePicker theme={doc.theme} uiLang={uiLang} onChange={(patch) => setDoc((d) => ({ ...d, theme: { ...d.theme, ...patch } }))} />
        <label className="field check">
          <input type="checkbox" checked={doc.theme.dark} onChange={(e) => setDoc((d) => ({ ...d, theme: { ...d.theme, dark: e.target.checked } }))} />
          {ui("darkMode", uiLang)}
        </label>
        <div className="field">
          <label htmlFor="site-wa">{ui("whatsapp", uiLang)}</label>
          <input id="site-wa" inputMode="numeric" value={doc.whatsapp} onChange={(e) => setDoc((d) => ({ ...d, whatsapp: e.target.value.replace(/\D/g, "").slice(0, 15) }))} />
          <small>{ui("whatsappHint", uiLang)}</small>
        </div>
        {doc.whatsapp && (
          <FieldsEditor
            slug={slug}
            idPrefix="wa" fields={[{ key: "whatsappMsg", kind: "text", label: { en: ui("whatsappMsg", "en"), zh: ui("whatsappMsg", "zh") } }]}
            data={{ whatsappMsg: doc.whatsappMsg ?? { en: "", zh: "" } }}
            onChange={(_, v) => setDoc((d) => ({ ...d, whatsappMsg: { en: String(v.en).slice(0, 300), zh: String(v.zh).slice(0, 300) } }))}
            uiLang={uiLang}
          />
        )}
        <label className="field check">
          <input type="checkbox" checked={doc.demo} onChange={(e) => setDoc((d) => ({ ...d, demo: e.target.checked }))} />
          {ui("demoBanner", uiLang)}
        </label>
        {live && (
          <button type="button" className="btn small danger" disabled={publishing} onClick={onUnpublish}>{ui("unpublish", uiLang)}</button>
        )}
      </div>
    </div>
  );
}
