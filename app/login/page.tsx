import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { getPublished } from "@/lib/store";
import { parseLang, ui, uiMixed, UI_COOKIE } from "@/lib/ui";
import UiLangToggle from "@/components/UiLangToggle";
import ThemeToggle from "@/components/ThemeToggle";
import LoginForm from "@/components/LoginForm";
import Icon from "@/components/Icon";
import LandingPreview from "@/components/LandingPreview";
import "../landing.css";

export const dynamic = "force-dynamic";

const FEATURES = [
  ["spark", "f1t", "f1d"],
  ["chat", "f2t", "f2d"],
  ["faq", "f3t", "f3d"],
  ["layers", "f4t", "f4d"],
] as const;

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentUser()) redirect("/");
  const lang = parseLang((await cookies()).get(UI_COOKIE)?.value);
  const { error } = await searchParams;
  const [hasDemo, hasDemoMe] = await Promise.all([getPublished("tembusu"), getPublished("rae-lim")]).then((d) => d.map(Boolean)).catch(() => [false, false]);
  return (
    // One landmark for the whole page: the pitch headline is the page's h1 and the sign-in card
    // (its own h2) is a labelled region inside it, read right after the headline.
    <main className="land" lang={lang === "zh" ? "zh-Hans" : "en"}>
      <header className="land-head">
        <p className="logo">{ui("product", lang)}</p>
        <h1 className="hero-line">{ui("heroLine", lang)}</h1>
      </header>
      <section className="land-form" aria-labelledby="auth-title">
        <div className="auth">
          <div className="auth-top">
            <UiLangToggle lang={lang} />
            <ThemeToggle lang={lang} />
          </div>
          <LoginForm lang={lang} initialError={error === "link" ? "errLink" : undefined} />
          <p className="assure">{uiMixed("assure", lang)}</p>
        </div>
      </section>
      <section className="land-rest">
        <div className="land-intro">
          <div>
            <h2 className="sr-only">{ui("howT", lang)}</h2>
            <p className="sub">{uiMixed("heroSub", lang)}</p>
            <ol className="how">
              {(["how1", "how2", "how3"] as const).map((k, i) => (
                <li key={k}>
                  <b aria-hidden="true">{i + 1}</b>
                  {ui(k, lang)}
                </li>
              ))}
            </ol>
            {(hasDemo || hasDemoMe) && (
              <p className="demo-links">
                {hasDemoMe && (
                  <a className="demo-link" href={`/s/rae-lim${lang === "zh" ? "?lang=zh" : ""}`} target="_blank" rel="noopener noreferrer">
                    {ui("seeDemoMe", lang)} <Icon name="external" size={15} />
                  </a>
                )}
                {hasDemo && (
                  <a className="demo-link" href={`/s/tembusu${lang === "zh" ? "?lang=zh" : ""}`} target="_blank" rel="noopener noreferrer">
                    {ui("seeDemo", lang)} <Icon name="external" size={15} />
                  </a>
                )}
              </p>
            )}
          </div>
          <LandingPreview lang={lang} />
        </div>
        <h2 className="sr-only">{ui("featT", lang)}</h2>
        <ul className="feat">
          {FEATURES.map(([icon, t, d]) => (
            <li key={t}>
              <Icon name={icon} size={20} />
              <strong>{ui(t, lang)}</strong>
              <span>{ui(d, lang)}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
