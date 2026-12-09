import Link from "next/link";
import { Lang, pick, Site } from "@/lib/types";
import { siteHealth } from "@/lib/siteHealth";
import { liveLabel, liveUrl, ui } from "@/lib/ui";
import UiLangToggle from "@/components/UiLangToggle";
import ThemeToggle from "@/components/ThemeToggle";
import CreateSiteForm from "@/components/CreateSiteForm";
import DeleteSiteButton from "@/components/DeleteSiteButton";
import DuplicateSiteButton from "@/components/DuplicateSiteButton";
import { ShareButton } from "@/components/SharePanel";
import "@/app/dash.css";

function ago(iso: string, lang: Lang): string {
  const diff = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(diff)) return "";
  const rtf = new Intl.RelativeTimeFormat(lang === "zh" ? "zh-Hans" : "en", { numeric: "auto" });
  const sec = Math.round(diff / 1000);
  if (Math.abs(sec) < 60) return ui("justNow", lang);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [u, n] of units) if (Math.abs(sec) >= n) return rtf.format(Math.round(sec / n), u);
  return "";
}

/** The owner's home screen: their sites and the form to create another. */
export default function DashboardView({ sites, leads, email, host, lang }: { sites: Site[]; leads: Record<string, number>; email: string; host: string; lang: Lang }) {
  const sample = liveLabel("x", host);
  const prefix = sample.startsWith(host);
  return (
    <div className="dash" lang={lang === "zh" ? "zh-Hans" : "en"}>
      <header className="dash-top">
        <div className="dash-brand">
          <p className="logo">{ui("product", lang)}</p>
          <p className="muted tagline">{ui("tagline", lang)}</p>
        </div>
        <div className="who">
          <span className="who-email" title={email}>{email}</span>
          <form action="/auth/signout" method="post">
            <button className="btn small">{ui("signOut", lang)}</button>
          </form>
          <UiLangToggle lang={lang} />
          <ThemeToggle lang={lang} />
        </div>
      </header>

      <main className="dash-main">
        <section>
          <h1>{ui("yourSites", lang)}</h1>
          {sites.length === 0 && (
            <div className="empty dash-empty">
              <h2>{ui("emptyTitle", lang)}</h2>
              <p>{ui("emptyLine", lang)}</p>
              <p className="empty-point" aria-hidden="true"><span className="arrow-r">→</span><span className="arrow-d">↓</span> {ui("emptyPoint", lang)}</p>
            </div>
          )}
          <ul className="site-list">
            {sites.map((s) => {
              const health = siteHealth(s);
              const dirty = s.published && JSON.stringify(s.published) !== JSON.stringify(s.draft);
              return (
                <li key={s.slug} className="site-row">
                  <span className="swatch" style={{ background: s.draft.theme.primary }} aria-hidden="true" />
                  <div className="site-info">
                    <h2><Link href={`/builder/${s.slug}`}>{pick(s.draft.name, lang)}</Link></h2>
                    <p className="muted">
                      {liveLabel(s.slug, host)} · {s.draft.blocks.length} {ui("sections", lang)}
                    </p>
                    <p>
                      <span className={`pill ${s.published ? "ok" : ""}`}>{ui(s.published ? "live" : "draft", lang)}</span>
                      {dirty && <span className="pill warn">{ui("changes", lang)}</span>}
                      {(leads[s.slug] ?? 0) > 0 && <span className="pill badge">{leads[s.slug]} {ui("newEnquiries", lang)}</span>}
                    </p>
                    {health.ready ? (
                      <p className="health-ok"><span aria-hidden="true">✓</span> {ui("healthAllSet", lang)}</p>
                    ) : (
                      <details className="health">
                        <summary>
                          <span className="health-bar" aria-hidden="true">
                            {health.items.map((i) => <i key={i.key} className={i.done ? "on" : ""} />)}
                          </span>
                          <span className="health-text">{ui("healthProgress", lang).replace("{done}", String(health.done)).replace("{total}", String(health.total))}</span>
                          <span className="sr-only"> · {ui("healthWhat", lang)}</span>
                        </summary>
                        <ul className="health-list">
                          {health.items.map((i) => (
                            <li key={i.key} className={i.done ? "is-done" : "is-todo"}>
                              <span className="mark" aria-hidden="true">{i.done ? "✓" : "○"}</span>
                              {i.done ? (
                                <span>{pick(i.label, lang)}<span className="sr-only"> ({ui("healthDone", lang)})</span></span>
                              ) : (
                                <Link href={`/builder/${s.slug}`}>{pick(i.label, lang)}<span className="sr-only"> ({ui("healthTodo", lang)})</span> →</Link>
                              )}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {s.updatedAt && ago(s.updatedAt, lang) && <p className="muted small-note">{ui("lastEdited", lang)} {ago(s.updatedAt, lang)}</p>}
                  </div>
                  <div className="site-actions">
                    <div className="act-main">
                    <Link className="btn primary" href={`/builder/${s.slug}`}>{ui("edit", lang)}</Link>
                    {s.published && (
                      <a className="btn" href={liveUrl(s.slug, host, lang)} target="_blank" rel="noopener noreferrer">
                        {ui("viewLive", lang)} ↗
                      </a>
                    )}
                    {s.published && <ShareButton slug={s.slug} host={host} name={pick(s.published.name, lang)} lang={lang} />}
                    <Link className="btn" href={`/builder/${s.slug}/enquiries`}>
                      {ui("enquiries", lang)}{(leads[s.slug] ?? 0) > 0 && <span className="count">{leads[s.slug]}</span>}
                    </Link>
                    {s.draft.chat?.enabled && (
                      <Link className="btn" href={`/builder/${s.slug}/chats`}>{ui("chats", lang)}</Link>
                    )}
                    </div>
                    <div className="act-end"><DuplicateSiteButton slug={s.slug} name={pick(s.draft.name, lang)} lang={lang} root={prefix ? `${host}/s/` : sample.slice(1)} prefix={prefix} /><DeleteSiteButton slug={s.slug} lang={lang} /></div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
        <aside aria-label={ui("newSite", lang)}>
          <CreateSiteForm lang={lang} root={prefix ? `${host}/s/` : sample.slice(1)} prefix={prefix} />
        </aside>
      </main>
    </div>
  );
}
