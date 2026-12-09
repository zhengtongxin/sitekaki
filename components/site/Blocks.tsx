import type { CSSProperties, ReactNode } from "react";
import { Block, Lang, SiteDoc, pick, waLink } from "@/lib/types";
import { linkUrl, safeEmail, safeUrl } from "@/lib/validate";
import { st } from "@/lib/siteText";
import { visibleDoc } from "@/lib/visible";
import LeadForm from "./LeadForm";
import ChatWidget from "./ChatWidget";
import MobileNav from "./MobileNav";
import NavSpy from "./NavSpy";
import Gallery from "./Lightbox";
import OpenNow from "./OpenNow";
import CopyButton from "./CopyButton";
import QrZoom from "./QrZoom";
import PreviewGuard from "./PreviewGuard";
import LangSuggest from "./LangSuggest";

/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */

interface Ctx {
  lang: Lang;
  slug: string;
  doc: SiteDoc;
  /** true inside the builder: links and forms are shown but do nothing */
  inert?: boolean;
  /** true on the owner's draft preview page: the enquiry form validates but never sends */
  draft?: boolean;
}

/** Decorative "opens elsewhere" arrow: hidden from screen readers (they would read it as "north east arrow"). */
const Ext = () => <span aria-hidden="true"> ↗</span>;

/** tel: link target: digits only, with a leading + kept. The display text stays as typed. */
const telHref = (v: unknown) => {
  const s = String(v ?? "").trim();
  const d = s.replace(/\D/g, "");
  return d ? `tel:${s.startsWith("+") ? "+" : ""}${d}` : "";
};
const mapsSearch = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
const oneLine = (s: string) => s.replace(/\s*\n\s*/g, ", ");


const Guard = ({ on, children }: { on?: boolean; children: ReactNode }) => (on ? <PreviewGuard>{children}</PreviewGuard> : <>{children}</>);

const list = (v: any): any[] => (Array.isArray(v) ? v : []);
const initials = (name: string) =>
  name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join("").toUpperCase() || "·";

/** Editor only: marks text the owner can edit in place (see components/builder/InlineText.tsx). Published pages get no attribute. */
const ieAttr = (on: boolean | undefined, key: string) => (on ? { "data-ie": key } : undefined);

function Section({ block, title, children, narrow, alt, ie }: { block: Block; title?: string; children: ReactNode; narrow?: boolean; alt?: boolean; ie?: boolean }) {
  return (
    <section id={`b-${block.id}`} className={`s-sec s-${block.type}${alt ? " s-alt" : ""}`}>
      <div className={narrow ? "s-wrap s-narrow" : "s-wrap"}>
        {title && <h2 {...ieAttr(ie, "title")}>{title}</h2>}
        {children}
      </div>
    </section>
  );
}

const siteWa = (doc: SiteDoc, lang: Lang) => waLink(doc.whatsapp, pick(doc.whatsappMsg, lang));

export function contactTarget(doc: SiteDoc, lang: Lang): string {
  const b = doc.blocks.find((x) => x.type === "contact" && !x.hidden);
  if (b) return `#b-${b.id}`;
  return doc.whatsapp ? siteWa(doc, lang) : "#";
}

export function RenderBlock({ block, ctx, index = 0 }: { block: Block; ctx: Ctx; index?: number }) {
  const { lang, doc } = ctx;
  const alt = index % 2 === 1;
  const d = block.data;
  const t = (v: any) => pick(v, lang);
  const ie = (key: string) => ieAttr(ctx.inert, key);

  switch (block.type) {
    case "hero": {
      const img = safeUrl(d.image);
      if (doc.kind === "personal") {
        const photo = safeUrl(d.photo);
        return (
          <section id={`b-${block.id}`} className="s-hero s-intro-me">
            <div className="s-wrap">
              {photo ? <img className="s-me-photo" src={photo} alt={pick(doc.name, lang)} fetchPriority="high" decoding="async" referrerPolicy="no-referrer" /> : <span className="s-me-photo" aria-hidden="true">{initials(pick(doc.name, lang))}</span>}
              {t(d.eyebrow) && <p className="s-eyebrow" {...ie("eyebrow")}>{t(d.eyebrow)}</p>}
              <h1 {...ie("title")}>{t(d.title)}</h1>
              {t(d.subtitle) && <p className="s-lead" {...ie("subtitle")}>{t(d.subtitle)}</p>}
              {t(d.cta) && (
                <a className="s-btn s-btn-lg" href={contactTarget(doc, lang)} {...ie("cta")}>
                  {t(d.cta)}
                </a>
              )}
            </div>
          </section>
        );
      }
      const rating = Number(d.rating);
      const hasRating = Number.isFinite(rating) && rating >= 1 && rating <= 5;
      const ratingText = hasRating ? rating.toFixed(1) : "";
      const count = Math.floor(Number(d.ratingCount));
      const wa = doc.whatsapp ? siteWa(doc, lang) : "";
      return (
        <section id={`b-${block.id}`} className={`s-hero${img ? " s-hero-pic" : ""}`}>
          <div className="s-wrap">
            <div className="s-hero-grid">
              <div className="s-hero-text">
                {t(d.eyebrow) && <p className="s-eyebrow" {...ie("eyebrow")}>{t(d.eyebrow)}</p>}
                <h1 {...ie("title")}>{t(d.title)}</h1>
                {t(d.subtitle) && <p className="s-lead" {...ie("subtitle")}>{t(d.subtitle)}</p>}
                {(t(d.cta) || wa) && (
                  <div className="s-hero-actions">
                    {t(d.cta) && (
                      <a className="s-btn s-btn-lg" href={contactTarget(doc, lang)} {...ie("cta")}>
                        {t(d.cta)}
                      </a>
                    )}
                    {wa && (
                      <a className="s-btn s-btn-lg s-btn-outline" href={wa} target="_blank" rel="noopener noreferrer">
                        {st("waUs", lang)}
                      </a>
                    )}
                  </div>
                )}
                {hasRating && (
                  <p className="s-rating">
                    <span className="s-sr">{`${st("ratingAria", lang).replace("{n}", ratingText)}${count > 0 ? `, ${count.toLocaleString("en")} ${st("reviewsWord", lang)}` : ""}`}</span>
                    <strong aria-hidden="true">{ratingText}</strong>
                    <span className="s-stars" aria-hidden="true">★</span>
                    <span aria-hidden="true">
                      {st("onGoogle", lang)}
                      {count > 0 && ` · ${count.toLocaleString("en")} ${st("reviewsWord", lang)}`}
                    </span>
                  </p>
                )}
              </div>
              {img && (
                <figure className="s-hero-media">
                  <img src={img} alt="" fetchPriority="high" decoding="async" referrerPolicy="no-referrer" />
                </figure>
              )}
            </div>
          </div>
        </section>
      );
    }
    case "about":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)} narrow>
          <p className="s-prose" {...ie("body")}>{t(d.body)}</p>
        </Section>
      );
    case "services":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)}>
          {t(d.intro) && <p className="s-intro" {...ie("intro")}>{t(d.intro)}</p>}
          <div className="s-grid">
            {list(d.items).map((it) => (
              <article className="s-card" key={it.id}>
                <div className="s-card-head">
                  <h3>{t(it.name)}</h3>
                  {it.price && <span className="s-price">{it.price}</span>}
                </div>
                {t(it.desc) && <p>{t(it.desc)}</p>}
              </article>
            ))}
          </div>
        </Section>
      );
    case "team":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)}>
          <div className="s-grid">
            {list(d.items).map((it) => (
              <article className="s-person" key={it.id}>
                {safeUrl(it.photo) ? (
                  <img className="s-avatar" src={safeUrl(it.photo)} alt="" width={64} height={64} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
                ) : (
                  <div className="s-avatar" aria-hidden="true">{initials(String(it.name ?? ""))}</div>
                )}
                <div>
                  <h3>{it.name}</h3>
                  <p className="s-role">{t(it.role)}</p>
                  {t(it.bio) && <p>{t(it.bio)}</p>}
                </div>
              </article>
            ))}
          </div>
        </Section>
      );
    case "reviews":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)}>
          <div
            className={`s-grid s-review-grid${list(d.items).length > 3 ? " s-snap" : ""}`}
            {...(list(d.items).length > 3 ? { role: "region", tabIndex: 0, "aria-label": t(d.title) || st("reviewsWord", lang) } : {})}
          >
            {list(d.items).map((it) => {
              const n = Math.max(1, Math.min(5, Number(it.rating) || 5));
              return (
                <figure className="s-card s-review" key={it.id}>
                  <div className="s-stars" role="img" aria-label={st("starsOf", lang).replace("{n}", String(n))}>
                    {"★".repeat(n)}
                    <span>{"★".repeat(5 - n)}</span>
                  </div>
                  <blockquote>{t(it.quote)}</blockquote>
                  {it.author && <figcaption>{it.author}</figcaption>}
                </figure>
              );
            })}
          </div>
        </Section>
      );
    case "gallery":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)}>
          <div className="s-grid s-gallery-grid">
            <Gallery
              lang={lang}
              inert={ctx.inert}
              items={list(d.items).map((it) => ({ id: String(it.id), url: safeUrl(it.url) || "", caption: t(it.caption) }))}
            />
          </div>
        </Section>
      );
    case "hours": {
      const address = t(d.address);
      const map = safeUrl(d.mapUrl) || (address ? mapsSearch(address) : "");
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)}>
          <div className="s-two">
            <div>
              <p className="s-address" {...ie("address")}>{address}</p>
              {(map || address) && (
                <p className="s-addr-acts">
                  {map && (
                    <a className="s-link" href={map} target="_blank" rel="noopener noreferrer">
                      {st("map", lang)}<span className="s-sr">: {address || pick(doc.name, lang)} {st("newTab", lang)}</span><Ext />
                    </a>
                  )}
                  {address && <CopyButton text={oneLine(address)} lang={lang} what={st("copyAddress", lang)} inert={ctx.inert} />}
                </p>
              )}
            </div>
            <OpenNow lang={lang} rows={list(d.rows).map((r) => ({ id: String(r.id), days: t(r.days), time: String(r.time ?? "") }))} />
          </div>
        </Section>
      );
    }
    case "contact":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)}>
          <div className="s-two">
            <div>
              {t(d.intro) && <p className="s-prose" {...ie("intro")}>{t(d.intro)}</p>}
              <ul className="s-contact-list">
                {safeEmail(d.email) && (
                  <li>
                    {st("email", lang)}: <a href={`mailto:${safeEmail(d.email)}`}>{safeEmail(d.email)}</a>
                  </li>
                )}
                {d.phone && (
                  <li>
                    {st("phone", lang)}: <a href={telHref(d.phone) || undefined}>{d.phone}</a>
                  </li>
                )}
                {doc.whatsapp && (
                  <li>
                    <a href={siteWa(doc, lang)} target="_blank" rel="noopener noreferrer">
                      {st("whatsapp", lang)}<span className="s-sr"> {st("newTab", lang)}</span><Ext />
                    </a>
                  </li>
                )}
              </ul>
            </div>
            <LeadForm slug={ctx.slug} lang={lang} inert={ctx.inert} draft={ctx.draft} personal={doc.kind === "personal"} whatsapp={doc.whatsapp ? siteWa(doc, lang) : undefined} />
          </div>
        </Section>
      );
    case "legal":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)} narrow>
          {list(d.items).map((it) => (
            <details key={it.id}>
              <summary>{t(it.name)}</summary>
              <p>{t(it.body)}</p>
            </details>
          ))}
        </Section>
      );
    case "announce": {
      const href = safeUrl(d.linkUrl) || contactTarget(doc, lang);
      return (
        <div id={`b-${block.id}`} className="s-announce">
          <div className="s-wrap">
            <span {...ie("text")}>{t(d.text)}</span>
            {t(d.linkText) && <a href={href}>{t(d.linkText)}<span aria-hidden="true"> →</span></a>}
          </div>
        </div>
      );
    }
    case "offer":
      return (
        <section id={`b-${block.id}`} className={`s-sec s-offer${alt ? " s-alt" : ""}`}>
          <div className="s-wrap">
            <div className="s-offer-card">
              <div>
                {t(d.badge) && <p className="s-badge" {...ie("badge")}>{t(d.badge)}</p>}
                <h2 {...ie("title")}>{t(d.title)}</h2>
                {t(d.body) && <p className="s-prose" {...ie("body")}>{t(d.body)}</p>}
                {t(d.terms) && <p className="s-fine" {...ie("terms")}>{t(d.terms)}</p>}
              </div>
              <div className="s-offer-side">
                {d.price && (
                  <p className="s-offer-price">
                    {d.price}
                    {d.was && (
                      <span className="s-offer-was">
                        <span className="s-sr">{st("usual", lang)} </span>
                        <s>{d.was}</s>
                      </span>
                    )}
                  </p>
                )}
                {t(d.cta) && (
                  <a className="s-btn" href={contactTarget(doc, lang)} {...ie("cta")}>
                    {t(d.cta)}
                  </a>
                )}
              </div>
            </div>
          </div>
        </section>
      );
    case "trust":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)}>
          <ul className="s-trust-list">
            {list(d.items).map((it) => (
              <li key={it.id}>
                {safeUrl(it.logo) ? (
                  <img src={safeUrl(it.logo)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
                ) : (
                  <span className="s-tick" aria-hidden="true">✓</span>
                )}
                <span>
                  <strong>{t(it.name)}</strong>
                  {t(it.detail) && <small>{t(it.detail)}</small>}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      );
    case "faq":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)} narrow>
          {list(d.items).map((it) => (
            <details key={it.id}>
              <summary>{t(it.q)}</summary>
              <p>{t(it.a)}</p>
            </details>
          ))}
        </Section>
      );
    case "locations":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)}>
          <div className="s-grid s-loc-grid">
            {list(d.items).map((it) => {
              const address = t(it.address);
              const q = encodeURIComponent(address);
              const wa = String(it.whatsapp ?? "").replace(/\D/g, "");
              return (
                <article className="s-card s-loc" key={it.id}>
                  <h3>{t(it.name)}</h3>
                  {address && (
                    <div className="s-loc-addr">
                      <p className="s-loc-address">{address}</p>
                      <CopyButton text={oneLine(address)} lang={lang} what={st("copyAddress", lang)} inert={ctx.inert} />
                    </div>
                  )}
                  <dl>
                    {t(it.mrt) && (
                      <div>
                        <dt>MRT</dt>
                        <dd>{t(it.mrt)}</dd>
                      </div>
                    )}
                    {t(it.hours) && (
                      <div>
                        <dt>{st("hours", lang)}</dt>
                        <dd>{t(it.hours)}</dd>
                      </div>
                    )}
                  </dl>
                  {(address || telHref(it.phone) || wa) && (
                    <div className="s-acts">
                      {address && (
                        <a className="s-act" href={mapsSearch(address)} target="_blank" rel="noopener noreferrer">
                          <span>{st("directions", lang)}<span className="s-sr"> {t(it.name)} {st("newTab", lang)}</span></span><Ext />
                        </a>
                      )}
                      {telHref(it.phone) && (
                        <a className="s-act" href={telHref(it.phone)}>
                          <span>{st("call", lang)}<span className="s-sr"> {t(it.name)}</span> <bdi>{String(it.phone)}</bdi></span>
                        </a>
                      )}
                      {wa && (
                        <a className="s-act" href={waLink(wa, pick(doc.whatsappMsg, lang))} target="_blank" rel="noopener noreferrer">
                          <span>{st("whatsapp", lang)}<span className="s-sr"> {t(it.name)} {st("newTab", lang)}</span></span><Ext />
                        </a>
                      )}
                    </div>
                  )}
                  {d.showMap && address && (
                    <iframe
                      className="s-map"
                      title={`${st("mapOf", lang)} ${t(it.name)}`}
                      src={`https://www.google.com/maps?q=${q}&output=embed`}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      style={ctx.inert ? { pointerEvents: "none" } : undefined}
                    />
                  )}
                </article>
              );
            })}
          </div>
        </Section>
      );
    case "timetable": {
      const rows = list(d.rows).filter((r) => t(r.name) || r.time);
      const days: string[] = [];
      for (const r of rows) if (!days.includes(t(r.day))) days.push(t(r.day));
      const hasWho = rows.some((r) => r.who);
      const H = { day: st("ttDay", lang), time: st("ttTime", lang), name: st("ttClass", lang), who: st("ttWho", lang) };
      const cap = t(d.title) || H.day;
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)}>
          {t(d.note) && <p className="s-intro" {...ie("note")}>{t(d.note)}</p>}
          <div className="s-tt">
            <table className="s-tt-table">
              <caption className="s-sr">{cap}</caption>
              <thead>
                <tr>
                  <th scope="col">{H.day}</th>
                  <th scope="col">{H.time}</th>
                  <th scope="col">{H.name}</th>
                  {hasWho && <th scope="col">{H.who}</th>}
                </tr>
              </thead>
              {days.map((day) => {
                const rs = rows.filter((r) => t(r.day) === day);
                return (
                  <tbody key={day}>
                    {rs.map((r, i) => (
                      <tr key={r.id}>
                        {i === 0 && <th scope="rowgroup" rowSpan={rs.length} className="s-tt-dayc">{day}</th>}
                        <td className="s-tt-time">{r.time}</td>
                        <td className="s-tt-name">{t(r.name)}</td>
                        {hasWho && <td className="s-tt-who">{r.who}</td>}
                      </tr>
                    ))}
                  </tbody>
                );
              })}
            </table>
            <div className="s-tt-stack">
              {days.map((day) => (
                <section className="s-tt-day" key={day} aria-label={day}>
                  <h3 aria-hidden="true">{day}</h3>
                  <ul>
                    {rows.filter((r) => t(r.day) === day).map((r) => (
                      <li key={r.id}>
                        <span className="s-tt-time">{r.time}</span>
                        <span>
                          <strong>{t(r.name)}</strong>
                          {r.who && <small>{r.who}</small>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        </Section>
      );
    }
    case "payment": {
      const qr = safeUrl(d.qr);
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)}>
          <div className="s-two">
            <div>
              {t(d.intro) && <p className="s-prose" {...ie("intro")}>{t(d.intro)}</p>}
              <dl className="s-pay">
                {d.paynow && (
                  <div>
                    <dt>PayNow</dt>
                    <dd>
                      <span className="s-pay-num">
                        <strong>{d.paynow}</strong>
                        <CopyButton text={String(d.paynow)} lang={lang} what={st("copyPayNow", lang)} inert={ctx.inert} />
                      </span>
                      {d.payee && <small>{st("payeeLabel", lang)}: {d.payee}</small>}
                    </dd>
                  </div>
                )}
                {list(d.methods).map((m) => (
                  <div key={m.id}>
                    <dt>{t(m.name)}</dt>
                    <dd>{t(m.detail)}</dd>
                  </div>
                ))}
              </dl>
              {t(d.after) && (
                <div className="s-pay-after" role="note">
                  <span className="s-pay-after-label">{st("afterPay", lang)}</span>
                  <p {...ie("after")}>{t(d.after)}</p>
                </div>
              )}
              {doc.whatsapp && (
                <a className="s-link" href={siteWa(doc, lang)} target="_blank" rel="noopener noreferrer">
                  {st("whatsapp", lang)}<Ext />
                </a>
              )}
            </div>
            {qr && (
              <figure className="s-qr">
                <QrZoom url={qr} alt={st("qrAlt", lang)} caption={st("scanPay", lang)} lang={lang} inert={ctx.inert} />
                <figcaption>{st("scanPay", lang)}</figcaption>
              </figure>
            )}
          </div>
        </Section>
      );
    }
    case "links":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)} narrow>
          <ul className="s-link-list">
            {list(d.items).filter((it) => t(it.label)).map((it) => {
              const href = linkUrl(it.url);
              return (
                <li key={it.id}>
                  {href ? (
                    <a href={ctx.inert ? undefined : href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{t(it.label)}{href.startsWith("http") && <span className="s-sr"> {st("newTab", lang)}</span>}</a>
                  ) : (
                    <span>{t(it.label)}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      );
    case "experience":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)} narrow>
          <ol className="s-exp">
            {list(d.items).map((it) => (
              <li key={it.id}>
                <span className="s-exp-when">{it.period ? String(it.period) : ""}</span>
                <div className="s-exp-body">
                  <strong>{t(it.role)}</strong>
                  {t(it.org) && <span className="s-exp-org">{t(it.org)}</span>}
                  {t(it.desc) && <p>{t(it.desc)}</p>}
                </div>
              </li>
            ))}
          </ol>
        </Section>
      );
    case "projects":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)}>
          <div className="s-grid">
            {list(d.items).map((it) => {
              const href = linkUrl(it.url);
              const img = safeUrl(it.image);
              return (
                <article key={it.id} className="s-card s-proj">
                  {img && <img src={img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />}
                  <h3>{t(it.name)}</h3>
                  {t(it.desc) && <p>{t(it.desc)}</p>}
                  {href && (
                    <a className="s-proj-link" href={ctx.inert ? undefined : href} target="_blank" rel="noopener noreferrer">{st("viewProject", lang)}<span className="s-sr"> {t(it.name)}</span><Ext /></a>
                  )}
                </article>
              );
            })}
          </div>
        </Section>
      );
    case "posts":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)} narrow>
          <ul className="s-post-list">
            {list(d.items).filter((it) => t(it.name)).map((it) => {
              const href = linkUrl(it.url);
              const inner = (
                <>
                  {it.date && <span className="s-post-date">{String(it.date)}</span>}
                  <strong>{t(it.name)}</strong>
                  {t(it.note) && <span className="s-post-note">{t(it.note)}</span>}
                  {href && <span className="s-post-go" aria-hidden="true">↗</span>}
                  {href && href.startsWith("http") && <span className="s-sr"> {st("newTab", lang)}</span>}
                </>
              );
              return (
                <li key={it.id}>
                  {href ? (
                    <a className="s-post-row" href={ctx.inert ? undefined : href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{inner}</a>
                  ) : (
                    <div className="s-post-row">{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      );
    case "skills":
      return (
        <Section alt={alt} block={block} ie={ctx.inert} title={t(d.title)} narrow>
          <ul className="s-skill-list">
            {list(d.items).filter((it) => t(it.name)).map((it) => (
              <li key={it.id}>{t(it.name)}</li>
            ))}
          </ul>
        </Section>
      );
  }
}

const NAV_TYPES = ["about", "projects", "experience", "posts", "services", "team", "reviews", "timetable", "gallery", "hours", "locations", "faq", "payment", "contact"];

const navLinks = (doc: SiteDoc, lang: Lang) =>
  doc.blocks.filter((b) => NAV_TYPES.includes(b.type) && pick(b.data.title, lang)).slice(0, 6);

export function SiteHeader({ ctx, langHref }: { ctx: Ctx; langHref: (l: Lang) => string }) {
  const { lang } = ctx;
  // Links and the skip target follow what will be published; the editor canvas still renders hidden sections (dimmed).
  const doc = visibleDoc(ctx.doc);
  const links = navLinks(doc, lang);
  const first = doc.blocks[0];
  return (
    <>
      <a className="s-skip" href={first ? `#b-${first.id}` : "#top"} tabIndex={ctx.inert ? -1 : undefined}>{st("skip", lang)}</a>
      <NavSpy inert={ctx.inert} />
      {doc.demo && <section className="s-demo" aria-label={st("demoLabel", lang)}>{st(doc.kind === "personal" ? "demoMe" : "demo", lang)}</section>}
      <header className="s-header">
        <div className="s-wrap s-header-in">
          <a className="s-brand" href="#top">{pick(doc.name, lang)}</a>
          <nav className="s-dnav" aria-label={st("sections", lang)}>
            {links.map((b) => (
              <a key={b.id} href={`#b-${b.id}`}>{pick(b.data.title, lang)}</a>
            ))}
          </nav>
          <div className="s-lang" role="group" aria-label={st("language", lang)}>
            <a href={langHref("en")} aria-current={lang === "en" ? "true" : undefined} lang="en" hrefLang="en">EN</a>
            <a href={langHref("zh")} aria-current={lang === "zh" ? "true" : undefined} lang="zh" hrefLang="zh-Hans">中文</a>
          </div>
          <MobileNav lang={lang} inert={ctx.inert} links={links.map((b) => ({ href: `#b-${b.id}`, label: pick(b.data.title, lang) }))} />
        </div>
      </header>
      {!ctx.inert && !ctx.draft && <LangSuggest slug={ctx.slug} lang={lang} hrefs={{ en: langHref("en"), zh: langHref("zh") }} hint={st("langHint", lang === "zh" ? "en" : "zh")} action={st("langSwitch", lang === "zh" ? "en" : "zh")} dismiss={st("dismiss", lang === "zh" ? "en" : "zh")} />}
    </>
  );
}

/** `draftChat`: inside the builder, the assistant answers from the unpublished draft. */
export function SiteFooter({ ctx, draftChat }: { ctx: Ctx; draftChat?: boolean }) {
  const { lang } = ctx;
  // Footer links, chat topics and the chat's "enquiry form" hand-off follow what will be published (no hidden sections).
  const doc = visibleDoc(ctx.doc);
  const form = doc.blocks.find((b) => b.type === "contact");
  const has = (...types: string[]) => doc.blocks.some((b) => types.includes(b.type));
  const topics = [
    has("services") && st("tPrices", lang),
    has("timetable") && st("tTimetable", lang),
    has("payment") && st("tPay", lang),
    has("hours", "locations") && st("tHours", lang),
    has("offer") && st("tOffer", lang),
    st("tBook", lang),
  ].filter(Boolean) as string[];
  return (
    <>
      <footer className="s-footer" inert={ctx.inert}>
        <div className="s-wrap">
          <nav className="s-foot-nav" aria-label={st("footerNav", lang)}>
            {navLinks(doc, lang).map((b) => (
              <a key={b.id} href={`#b-${b.id}`}>{pick(b.data.title, lang)}</a>
            ))}
            <a className="s-totop" href="#top">↑ {st("toTop", lang)}</a>
          </nav>
          <p className="s-copy">© {new Date().getFullYear()} {pick(doc.name, lang)}. {st("rights", lang)}</p>
        </div>
      </footer>
      {(doc.whatsapp || doc.chat?.enabled) && (
        <Guard on={ctx.inert}>
        <div className="s-float" role="region" aria-label={st("quickContact", lang)}>
          {doc.chat?.enabled && (
            <ChatWidget
              slug={ctx.slug}
              lang={lang}
              greeting={pick(doc.chat.greeting, lang)}
              whatsappHref={doc.whatsapp ? siteWa(doc, lang) : undefined}
              formHref={form ? `#b-${form.id}` : undefined}
              draft={draftChat}
              topics={topics.slice(0, 5)}
              personal={doc.kind === "personal"}
            />
          )}
          {doc.whatsapp && (
            <a className="s-wa" href={siteWa(doc, lang)} target="_blank" rel="noopener noreferrer" tabIndex={ctx.inert ? -1 : undefined}>
              {st("whatsapp", lang)}<span className="s-sr"> {st("newTab", lang)}</span>
            </a>
          )}
        </div>
        </Guard>
      )}
    </>
  );
}

/** Works out readable text colours for the owner's chosen brand colour. */
/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two #rrggbb colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Text colour for use on top of `bg` that always meets WCAG AA (4.5:1).
 *  Prefers white, then the site's near-black, then pure black (always reaches 4.5 when white does not). */
export function readableOn(bg: string): string {
  const hex = /^#[0-9a-fA-F]{6}$/.test(bg) ? bg : "#2563eb";
  if (contrast(hex, "#ffffff") >= 4.5) return "#ffffff";
  if (contrast(hex, "#111418") >= 4.5) return "#111418";
  return "#000000";
}

/** Backdrops that accent text sits on: the page, the alternate section, and the 13% brand tint at the start of the hero gradient. */
const lightBackdrops = (hex: string): string[] => {
  const tint = "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.13 + 255 * 0.87).toString(16).padStart(2, "0")).join("");
  return ["#ffffff", "#f5f6f4", tint];
};

/** The primary colour darkened just enough to read as text (4.5:1) on a light page, the alternate section and the tinted hero. Dark colours come back unchanged. */
export function textOnLight(hex: string): string {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const grounds = lightBackdrops(hex);
  for (let k = 1; k >= 0; k -= 0.02) {
    const c = "#" + ch.map((v) => Math.round(v * k).toString(16).padStart(2, "0")).join("");
    if (grounds.every((g) => contrast(c, g) >= 4.5)) return c;
  }
  return "#000000";
}

/** The primary colour lightened just enough to read as text (4.5:1) on the dark page, cards and the tinted hero. Starts from the 45% white mix the dark theme always used. */
export function textOnDark(hex: string): string {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const to = (v: number[]) => "#" + v.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
  const base = [0x10, 0x13, 0x14];
  const grounds = ["#101314", "#171b1d", "#1b2022", to(ch.map((v, i) => v * 0.18 + base[i] * 0.82))];
  for (let t = 0.45; t <= 1; t += 0.02) {
    const c = to(ch.map((v) => v * (1 - t) + 255 * t));
    if (grounds.every((g) => contrast(c, g) >= 4.5)) return c;
  }
  return "#ffffff";
}

export function themeVars(doc: SiteDoc): CSSProperties {
  const hex = /^#[0-9a-fA-F]{6}$/.test(doc.theme.primary) ? doc.theme.primary : "#2563eb";
  const text = doc.theme.dark ? textOnDark(hex) : textOnLight(hex);
  return { "--s-primary": hex, "--s-on-primary": readableOn(hex), ...(text !== hex ? { "--s-primary-text": text } : {}) } as CSSProperties;
}

/** Style choices as data attributes; absent fields add nothing, so old documents render exactly as before. */
export function themeAttrs(doc: SiteDoc): Record<string, string> {
  const { font, radius, hero } = doc.theme;
  return {
    ...(font ? { "data-font": font } : {}),
    ...(radius ? { "data-radius": radius } : {}),
    ...(hero ? { "data-hero": hero } : {}),
  };
}

export function SiteShell({ doc, lang, children }: { doc: SiteDoc; lang: Lang; children: ReactNode }) {
  return (
    <div id="top" className={`site${doc.theme.dark ? " site-dark" : ""}${doc.kind === "personal" ? " site-me" : ""}`} style={themeVars(doc)} {...themeAttrs(doc)} lang={lang === "zh" ? "zh-Hans" : "en"}>
      {children}
    </div>
  );
}
