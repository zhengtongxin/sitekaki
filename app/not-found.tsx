import Link from "next/link";
import { cookies } from "next/headers";
import { parseLang, UI_COOKIE } from "@/lib/ui";
import Icon from "@/components/Icon";
import OwnerStyles from "./_owner/OwnerStyles";
import OwnerTheme from "./_owner/theme";

const T = {
  en: { h: "Page not found", p: "The page you are looking for does not exist or has moved.", a: "Back to home" },
  zh: { h: "页面不存在", p: "您访问的页面不存在，或已被移动。", a: "返回首页" },
};

export default async function NotFound() {
  const lang = parseLang((await cookies()).get(UI_COOKIE)?.value);
  const other = lang === "zh" ? "en" : "zh";
  return (
    <OwnerStyles>
      <OwnerTheme />
      <main className="status" lang={lang === "zh" ? "zh-Hans" : "en"}>
        <div className="status-card">
          <span className="status-ic" aria-hidden="true"><Icon name="link" size={22} /></span>
          <h1>{T[lang].h}</h1>
          <p className="status-line">{T[lang].p}</p>
          <p className="status-alt" lang={other === "zh" ? "zh-Hans" : "en"}>{T[other].h}</p>
          <div className="status-actions">
            <Link href="/" className="btn primary">{T[lang].a}</Link>
          </div>
        </div>
      </main>
    </OwnerStyles>
  );
}
