import { cookies } from "next/headers";
import { parseLang, UI_COOKIE } from "@/lib/ui";
import Icon from "@/components/Icon";
import OwnerStyles from "../../_owner/OwnerStyles";

const T = {
  en: { h: "This site is not published", p: "The site you are looking for is unavailable. Check the address, or try again later." },
  zh: { h: "此网站尚未发布", p: "您访问的网站暂不可用。请检查网址，或稍后再试。" },
};

// No link to the dashboard: visitors of a published site are not the owner.
export default async function SiteNotFound() {
  const lang = parseLang((await cookies()).get(UI_COOKIE)?.value);
  const other = lang === "zh" ? "en" : "zh";
  return (
    <OwnerStyles>
      <main className="status" lang={lang === "zh" ? "zh-Hans" : "en"}>
        <div className="status-card">
          <span className="status-ic" aria-hidden="true"><Icon name="globe" size={22} /></span>
          <h1>{T[lang].h}</h1>
          <p className="status-line">{T[lang].p}</p>
          <p className="status-alt" lang={other === "zh" ? "zh-Hans" : "en"}>{T[other].h}</p>
        </div>
      </main>
    </OwnerStyles>
  );
}
