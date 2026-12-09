import { cookies } from "next/headers";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { getSite } from "@/lib/store";
import { Lang, pick } from "@/lib/types";
import { visibleDoc } from "@/lib/visible";
import { parseLang, ui, UI_COOKIE } from "@/lib/ui";
import { RenderBlock, SiteFooter, SiteHeader, SiteShell } from "@/components/site/Blocks";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Draft preview", robots: { index: false, follow: false } };

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string }> };

/**
 * Full-page preview of the owner's DRAFT, rendered with the same components as app/s/[slug]/page.tsx.
 * CSS: app/builder/layout.tsx loads globals.css + site.css. Nothing in globals.css styles bare elements, and its dark theme
 * is guarded by `:not(:has(body > .site))`, which holds because SiteShell and the bar below are both direct children of <body>.
 * Draft behaviour: the chat assistant answers from the draft (draftChat) and never saves visitor questions; the enquiry form
 * gets ctx.draft, so it validates but never calls the API and previewing never creates a real enquiry.
 */
export default async function DraftPreview({ params, searchParams }: Props) {
  const { slug } = await params;
  if (!(await currentUser())) redirect("/login");
  const site = await getSite(slug);
  if (!site) notFound();
  // Shows what would be published: hidden sections are left out, as on the live site.
  const doc = visibleDoc(site.draft);
  const lang = parseLang((await searchParams).lang);
  const uiLang = parseLang((await cookies()).get(UI_COOKIE)?.value);
  const ctx = { lang, slug, doc, draft: true };
  const langHref = (l: Lang) => (l === "zh" ? "?lang=zh" : "?lang=en");
  return (
    <>
      <div className="dp-bar" lang={uiLang === "zh" ? "zh-Hans" : "en"} role="region" aria-label={ui("prevBar", uiLang)}>
        <strong>{ui("prevBar", uiLang)}</strong>
        <a href={`/builder/${slug}`}>{ui("prevBack", uiLang)}</a>
      </div>
      {/* Stacks the sticky site header under the bar; the bar's own look is here too because only site.css loads on this page. */}
      <style>{`.dp-bar{position:sticky;top:0;z-index:50;display:flex;align-items:center;gap:12px;min-height:36px;padding:6px 16px;background:#14161c;color:#fff;font:600 13px/1.3 ui-sans-serif,system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}.dp-bar strong{font-weight:650}.dp-bar a{margin-left:auto;color:#fff;text-underline-offset:3px;white-space:nowrap}.dp-bar a:focus-visible{outline:2px solid #fff}body>.site .s-header{top:36px}.site [id^="b-"]{scroll-margin-top:calc(var(--s-head-h) + 44px)}@media(max-width:520px){.dp-bar{padding:6px 12px;gap:8px}}`}</style>
      <SiteShell doc={doc} lang={lang}>
        <SiteHeader ctx={ctx} langHref={langHref} />
        <main>
          {!doc.blocks.some((b) => b.type === "hero") && <h1 className="s-sr">{pick(doc.name, lang)}</h1>}
          {doc.blocks.map((b, i) => (
            <RenderBlock key={b.id} block={b} ctx={ctx} index={i} />
          ))}
        </main>
        <SiteFooter ctx={ctx} draftChat />
      </SiteShell>
    </>
  );
}
