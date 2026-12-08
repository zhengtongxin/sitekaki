import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublished } from "@/lib/store";
import { Lang, pick } from "@/lib/types";
import { parseLang } from "@/lib/ui";
import { heroImage, jsonLdScript, platformOrigin, siteJsonLd, siteUrl } from "@/lib/siteUrl";
import { RenderBlock, SiteFooter, SiteHeader, SiteShell } from "@/components/site/Blocks";

export const dynamic = "force-dynamic";

const load = cache(getPublished);

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string }> };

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
        {doc.blocks.map((b, i) => (
          <RenderBlock key={b.id} block={b} ctx={ctx} index={i} />
        ))}
      </main>
      <SiteFooter ctx={ctx} />
    </SiteShell>
  );
}
