"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Lang, waLink } from "@/lib/types";
import { ui, uiMixed } from "@/lib/ui";
import { safeEmail } from "@/lib/validate";
import UiLangToggle from "@/components/UiLangToggle";
import ThemeToggle from "@/components/ThemeToggle";
import LeadReply from "@/components/LeadReply";
import DeleteLeadButton from "@/components/DeleteLeadButton";
import { CapNote, SearchField, ShowMoreBar, fill, usePaging } from "@/components/OwnerListTools";
import { CHAT_PREFIX, NO_FILTERS, contactCounts, contactKey, filterLeads, hasActiveFilters, sortByDate, type LeadFilters } from "@/lib/leadFilter";
import "@/app/owner.css";

/** listLeads in lib/store.ts returns at most this many. */
export const LEADS_CAP = 500;

export type LeadRow = { id: string; name: string; contact: string; message: string; lang: Lang; createdAt: string };

/** "3 hours ago" in the page language; falls back to the full date after a month. */
export function relTime(iso: string, nowIso: string, lang: Lang): string {
  const diff = (new Date(iso).getTime() - new Date(nowIso).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(lang === "zh" ? "zh-CN" : "en", { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(0, "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  return new Intl.DateTimeFormat(lang === "zh" ? "zh-SG" : "en-SG", { dateStyle: "medium", timeZone: "Asia/Singapore" }).format(new Date(iso));
}

export const fullDate = (iso: string, lang: Lang): string =>
  new Intl.DateTimeFormat(lang === "zh" ? "zh-SG" : "en-SG", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Singapore" }).format(new Date(iso));

/** BCP 47 tag for a site or UI language. */
export const langAttr = (l: Lang) => (l === "zh" ? "zh-Hans" : "en");

/** Text clamped to a few lines, with a toggle shown only when it is really cut off. */
export function Clamp({ text, lang, textLang, lines = 3, className = "" }: { text: string; lang: Lang; textLang?: Lang; lines?: number; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => { if (!open) setCut(el.scrollHeight > el.clientHeight + 1); };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [text, open]);
  return (
    <div className={`ow-clamp ${className}`}>
      <p ref={ref} className={open ? "open" : ""} style={{ ["--lines" as string]: lines }} lang={textLang && textLang !== lang ? langAttr(textLang) : undefined}>{text}</p>
      {(cut || open) && (
        <button type="button" className="ow-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {ui(open ? "ownShowLess" : "ownShowMore", lang)}
        </button>
      )}
    </div>
  );
}

export const LangChip = ({ lang, ui: l }: { lang: Lang; ui: Lang }) => (
  <span className="ow-chip">{uiMixed(lang === "zh" ? "ownLangZh" : "ownLangEn", l)}</span>
);

/** Email, phone or WhatsApp link when the text looks like one; plain text (in the enquiry's language) otherwise. Never raw HTML. */
function Contact({ value, lang }: { value: string; lang: Lang }) {
  const v = value.trim();
  const email = safeEmail(v);
  if (email) return <a href={`mailto:${email}`} className="ow-contact-link">{v}</a>;
  const digits = v.replace(/\D/g, "");
  if (/^\+?[\d\s()-]{7,20}$/.test(v) && digits.length >= 7 && digits.length <= 15) {
    const intl = /^[689]\d{7}$/.test(digits) ? `65${digits}` : digits;
    return (
      <span className="ow-phone">
        <a href={`tel:+${intl}`} className="ow-contact-link">{v}</a>
        <a href={waLink(intl)} target="_blank" rel="noopener noreferrer" className="ow-wa" aria-label={`WhatsApp ${v}`}>WhatsApp</a>
      </span>
    );
  }
  return <span className="ow-contact-text" lang={langAttr(lang)}>{v}</span>;
}

function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="ow-filter ow-chipset" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" className="btn small" aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

export default function EnquiriesView({ slug, siteName, lang, leads, now }: { slug: string; siteName: string; lang: Lang; leads: LeadRow[]; now: string }) {
  const [f, setF] = useState<LeadFilters>(NO_FILTERS);
  const [order, setOrder] = useState<"newest" | "oldest">("newest");
  const set = (p: Partial<LeadFilters>) => setF((c) => ({ ...c, ...p }));
  const counts = useMemo(() => contactCounts(leads), [leads]);
  const rows = useMemo(() => sortByDate(filterLeads(leads, f, new Date(now).getTime()), order), [leads, f, order, now]);
  const { visible, more } = usePaging(rows, "ow-lead-", JSON.stringify(f) + order);
  const active = hasActiveFilters(f);
  const resultText = rows.length === 1 ? ui("ownResultOne", lang) : fill(ui("ownResults", lang), { n: rows.length });
  const contactLabel = f.contact ? (leads.find((x) => contactKey(x.contact) === f.contact)?.contact.trim() ?? f.contact) : "";

  return (
    <div className="dash ow" lang={lang === "zh" ? "zh-Hans" : "en"}>
      <header className="dash-top ow-top">
        <div>
          <nav className="ow-crumbs" aria-label={ui("ownCrumbs", lang)}>
            <Link href="/"><span aria-hidden="true">← </span>{ui("ownBackDash", lang)}</Link>
            <span aria-hidden="true">/</span>
            <Link href={`/builder/${encodeURIComponent(slug)}`}>{ui("ownBackEditor", lang)}</Link>
          </nav>
          <h1 id="ow-title">{ui("enquiries", lang)} · {siteName}</h1>
          {leads.length > 0 && <p className="muted ow-count">{leads.length} {ui("ownCountLeads", lang)}</p>}
        </div>
        <div className="who">
          {leads.length > 0 && (
            <span className="ow-export">
              <a className="btn small" href={`/api/sites/${encodeURIComponent(slug)}/leads/export`} download>
                {ui("exportCsv", lang)}
              </a>
              {active && <span className="ow-export-note">{ui("ownExportAll", lang)}</span>}
            </span>
          )}
          <UiLangToggle lang={lang} />
          <ThemeToggle lang={lang} />
        </div>
      </header>
      <main aria-labelledby="ow-title">
      {leads.length === 0 ? (
        <div className="ow-empty">
          <h2>{ui("ownEmptyLeadsTitle", lang)}</h2>
          <p>{ui("ownEmptyLeadsHint", lang)}</p>
          <Link className="btn" href={`/builder/${encodeURIComponent(slug)}`}>{ui("ownBackEditor", lang)}</Link>
        </div>
      ) : (
        <>
        <div className="ow-tools">
          <SearchField lang={lang} value={f.query} onChange={(v) => set({ query: v })} placeholder={ui("ownSearchLeadsPh", lang)} />
          <div className="ow-chiprow">
            <Chips label={ui("ownSource", lang)} value={f.source} onChange={(v) => set({ source: v })}
              options={[["all", ui("ownAll", lang)], ["chat", ui("ownFromChat", lang)], ["form", ui("ownFromForm", lang)]]} />
            <Chips label={ui("ownLangFilter", lang)} value={f.lang} onChange={(v) => set({ lang: v })}
              options={[["all", ui("ownAll", lang)], ["en", "EN"], ["zh", "中文"]]} />
            <Chips label={ui("ownTime", lang)} value={f.range} onChange={(v) => set({ range: v })}
              options={[["all", ui("ownAnyTime", lang)], ["7d", ui("own7d", lang)], ["30d", ui("own30d", lang)]]} />
            <Chips label={ui("ownSort", lang)} value={order} onChange={setOrder}
              options={[["newest", ui("ownNewest", lang)], ["oldest", ui("ownOldest", lang)]]} />
          </div>
          <div className="ow-status">
            <p className="muted" role="status" aria-live="polite">{resultText}</p>
            {f.contact && (
              <button type="button" className="ow-chip ow-chip-btn" onClick={() => set({ contact: "" })} aria-label={`${fill(ui("ownContactFilter", lang), { x: contactLabel })}. ${ui("ownRemoveFilter", lang)}`}>
                {fill(ui("ownContactFilter", lang), { x: contactLabel })} <span aria-hidden="true">×</span>
              </button>
            )}
            {active && <button type="button" className="ow-more" onClick={() => setF(NO_FILTERS)}>{ui("ownClear", lang)}</button>}
          </div>
        </div>
        {rows.length === 0 ? (
          <div className="ow-empty">
            <h2>{ui("ownNoResultsTitle", lang)}</h2>
            <p>{ui("ownNoResultsHint", lang)}</p>
            <button type="button" className="btn" onClick={() => setF(NO_FILTERS)}>{ui("ownClear", lang)}</button>
          </div>
        ) : (
        <div className="ow-card">
          <table className="ow-table">
            <thead>
              <tr>
                <th className="c-when">{ui("when", lang)}</th>
                <th className="c-from">{ui("from", lang)}</th>
                <th className="c-contact">{ui("contact", lang)}</th>
                <th className="c-msg">{ui("message", lang)}</th>
                <th className="c-reply">{ui("lrCol", lang)}</th>
                <th className="c-del"><span className="sr-only">{ui("deleteLead", lang)}</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((x) => {
                const fromChat = CHAT_PREFIX.test(x.message);
                const text = fromChat ? x.message.replace(CHAT_PREFIX, "") : x.message;
                const key = contactKey(x.contact);
                const same = counts.get(key) ?? 0;
                return (
                  <tr key={x.id} id={`ow-lead-${x.id}`} tabIndex={-1}>
                    <td className="c-when"><time dateTime={x.createdAt} title={fullDate(x.createdAt, lang)}>{relTime(x.createdAt, now, lang)}</time></td>
                    <td className="c-from">
                      <strong lang={x.lang !== lang ? langAttr(x.lang) : undefined}>{x.name}</strong>
                      <span className="ow-chips">
                        <LangChip lang={x.lang} ui={lang} />
                        {fromChat && <span className="ow-chip chat">{ui("ownFromChat", lang)}</span>}
                      </span>
                    </td>
                    <td className="c-contact">
                      <Contact value={x.contact} lang={x.lang} />
                      {same > 1 && (
                        <button type="button" className="ow-chip ow-chip-btn ow-same" aria-pressed={f.contact === key} onClick={() => set({ contact: f.contact === key ? "" : key })}>
                          {fill(ui("ownSameContact", lang), { n: same })}
                        </button>
                      )}
                    </td>
                    <td className="c-msg"><Clamp text={text} lang={lang} textLang={x.lang} /></td>
                    <td className="c-reply"><LeadReply slug={slug} id={x.id} contact={x.contact} lang={lang} /></td>
                    <td className="c-del"><DeleteLeadButton slug={slug} id={x.id} lang={lang} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
        <ShowMoreBar lang={lang} shown={visible.length} total={rows.length} onMore={more} />
        <CapNote lang={lang} count={leads.length} cap={LEADS_CAP} />
        </>
      )}
      </main>
    </div>
  );
}
