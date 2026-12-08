import Link from "next/link";
import { Lang, pick, Site } from "@/lib/types";
import { liveLabel, liveUrl, ui } from "@/lib/ui";
import UiLangToggle from "@/components/UiLangToggle";
import CreateSiteForm from "@/components/CreateSiteForm";
import DeleteSiteButton from "@/components/DeleteSiteButton";

/** The owner's home screen: their sites and the form to create another. */
export default function DashboardView({ sites, leads, email, host, lang }: { sites: Site[]; leads: Record<string, number>; email: string; host: string; lang: Lang }) {
  const sample = liveLabel("x", host);
  const prefix = sample.startsWith(host);
  return (
    <div className="dash" lang={lang === "zh" ? "zh-Hans" : "en"}>
      <header className="dash-top">
        <div>
          <p className="logo">{ui("product", lang)}</p>
          <p className="muted">{ui("tagline", lang)}</p>
        </div>
        <div className="who">
          <span>{email}</span>
          <form action="/auth/signout" method="post">
            <button className="btn small">{ui("signOut", lang)}</button>
          </form>
          <UiLangToggle lang={lang} />
        </div>
      </header>

      <main className="dash-main">
        <section>
          <h1>{ui("yourSites", lang)}</h1>
          {sites.length === 0 && <p className="empty">{ui("noSites", lang)}</p>}
          <ul className="site-list">
            {sites.map((s) => {
              const dirty = s.published && JSON.stringify(s.published) !== JSON.stringify(s.draft);
              return (
                <li key={s.slug} className="site-row">
                  <span className="swatch" style={{ background: s.draft.theme.primary }} aria-hidden="true" />
                  <div className="site-info">
                    <h2>{pick(s.draft.name, lang)}</h2>
                    <p className="muted">
                      {liveLabel(s.slug, host)} · {s.draft.blocks.length} {ui("sections", lang)}
                    </p>
                    <p>
                      <span className={`pill ${s.published ? "ok" : ""}`}>{ui(s.published ? "live" : "draft", lang)}</span>
                      {dirty && <span className="pill warn">{ui("changes", lang)}</span>}
                    </p>
                  </div>
                  <div className="site-actions">
                    <Link className="btn primary" href={`/builder/${s.slug}`}>{ui("edit", lang)}</Link>
                    {s.published && (
                      <a className="btn" href={liveUrl(s.slug, host, lang)} target="_blank" rel="noopener noreferrer">
                        {ui("viewLive", lang)} ↗
                      </a>
                    )}
                    <Link className="btn" href={`/builder/${s.slug}/enquiries`}>
                      {ui("enquiries", lang)} ({leads[s.slug] ?? 0})
                    </Link>
                    {s.draft.chat?.enabled && (
                      <Link className="btn" href={`/builder/${s.slug}/chats`}>{ui("chats", lang)}</Link>
                    )}
                    <DeleteSiteButton slug={s.slug} lang={lang} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
        <aside>
          <CreateSiteForm lang={lang} root={prefix ? `${host}/s/` : sample.slice(1)} prefix={prefix} />
        </aside>
      </main>
    </div>
  );
}
