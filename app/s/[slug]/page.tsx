import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublished } from "@/lib/store";
import { Lang, pick } from "@/lib/types";
import { parseLang } from "@/lib/ui";
import { RenderBlock, SiteFooter, SiteHeader, SiteShell } from "@/components/site/Blocks";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const doc = await getPublished((await params).slug);
  if (!doc) return { title: "Not found" };
  const lang = parseLang((await searchParams).lang);
  const hero = doc.blocks.find((b) => b.type === "hero");
  return { title: pick(doc.name, lang), description: hero ? pick(hero.data.subtitle, lang) : undefined };
}

export default async function PublicSite({ params, searchParams }: Props) {
  const { slug } = await params;
  const doc = await getPublished(slug);
  if (!doc) notFound();
  const lang = parseLang((await searchParams).lang);
  const ctx = { lang, slug, doc };
  const langHref = (l: Lang) => (l === "zh" ? "?lang=zh" : "?lang=en");
  return (
    <SiteShell doc={doc} lang={lang}>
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
