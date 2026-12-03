import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { getPublished } from "@/lib/store";
import { parseLang, ui, UI_COOKIE } from "@/lib/ui";
import UiLangToggle from "@/components/UiLangToggle";
import LoginForm from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentUser()) redirect("/");
  const lang = parseLang((await cookies()).get(UI_COOKIE)?.value);
  const { error } = await searchParams;
  const hasDemo = !!(await getPublished("tembusu"));
  return (
    <div className="auth" lang={lang === "zh" ? "zh-Hans" : "en"}>
      <div className="auth-top">
        <p className="logo">{ui("product", lang)}</p>
        <UiLangToggle lang={lang} />
      </div>
      <LoginForm lang={lang} initialError={error === "link" ? "errLink" : undefined} />
      <ol className="steps">
        <li>{ui("pitch1", lang)}</li>
        <li>{ui("pitch2", lang)}</li>
        <li>{ui("pitch3", lang)}</li>
      </ol>
      {hasDemo && (
        <a className="demo-link" href={`/s/tembusu${lang === "zh" ? "?lang=zh" : ""}`} target="_blank" rel="noopener noreferrer">
          {ui("seeDemo", lang)} ↗
        </a>
      )}
    </div>
  );
}
