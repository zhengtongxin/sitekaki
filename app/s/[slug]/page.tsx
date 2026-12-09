import { cache } from "react";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { getPublished } from "@/lib/store";
import { Lang, pick, SiteDoc } from "@/lib/types";
import { visibleDoc } from "@/lib/visible";
import { parseLang } from "@/lib/ui";
import { heroImage, jsonLdScript, platformOrigin, siteJsonLd, siteUrl } from "@/lib/siteUrl";
import { RenderBlock, SiteFooter, SiteHeader, SiteShell } from "@/components/site/Blocks";

export const dynamic = "force-dynamic";

// Visitors never see hidden sections: everything below (viewport, metadata, JSON-LD, nav, footer, page) reads this.
const load = cache(async (slug: string): Promise<SiteDoc | null> => {
  const doc = await getPublished(slug);
  return doc && visibleDoc(doc);
});

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string }> };

// Browser bar follows the site's own look, never the owner app's theme: the solid hero is the primary colour,
// otherwise the page background (white, or the site-dark background from app/site.css). Same cached read as the page.
export async function generateViewport({ params }: Pick<Props, "params">): Promise<Viewport> {
  const doc = await load((await params).slug);
  if (!doc) return {};
  const primary = /^#[0-9a-fA-F]{6}$/.test(doc.theme.primary) ? doc.theme.primary : "#2563eb";
  return { themeColor: doc.theme.hero === "solid" ? primary : doc.theme.dark ? "#101314" : "#ffffff" };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const doc = await load(slug);
  if (!doc) return { title: "Not found" };
  const lang = parseLang((await searchParams).lang);
  const hero = doc.blocks.find((b) => b.type === "hero");
  const title = pick(doc.name, lang);
  const description = hero ? pick(hero.data.subtitle, lang) : undefined;
  const url = siteUrl(slug, lang);
  const image = heroImage(doc);
  // No hero photo: use the generated share card (app/s/[slug]/opengraph-image.tsx), one per language.
  const card = `${platformOrigin()}/s/${slug}/opengraph-image/${lang}`;
  const images = [{ url: image || card, ...(image ? {} : { width: 1200, height: 630, type: "image/png" }) }];
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: { en: siteUrl(slug, "en"), "zh-Hans": siteUrl(slug, "zh"), "x-default": siteUrl(slug, "en") },
    },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      locale: lang === "zh" ? "zh_CN" : "en_US",
      images,
    },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
    ...(doc.demo ? { robots: { index: false } } : {}),
  };
}

export default async function PublicSite({ params, searchParams }: Props) {
  const { slug } = await params;
  const doc = await load(slug);
  if (!doc) notFound();
  const lang = parseLang((await searchParams).lang);
  const ctx = { lang, slug, doc };
  const langHref = (l: Lang) => (l === "zh" ? "?lang=zh" : "?lang=en");
  const ld = siteJsonLd(doc, slug, lang);
  return (
    <SiteShell doc={doc} lang={lang}>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />}
      <SiteHeader ctx={ctx} langHref={langHref} />
      <main>
        {/* Hero hidden (or none): the page still gets one h1, the site name, for screen readers; section headings stay h2. */}
        {!doc.blocks.some((b) => b.type === "hero") && <h1 className="s-sr">{pick(doc.name, lang)}</h1>}
        {doc.blocks.map((b, i) => (
          <RenderBlock key={b.id} block={b} ctx={ctx} index={i} />
        ))}
      </main>
      <SiteFooter ctx={ctx} />
    </SiteShell>
  );
}
