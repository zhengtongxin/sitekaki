import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { getPublished } from "@/lib/store";
import { siteUrl } from "@/lib/siteUrl";
import { resolveCard } from "@/lib/ogCard";
import { OgCardView } from "@/lib/ogCardView";
import type { Lang } from "@/lib/types";

/*
 * Share card for every published site (WhatsApp, Facebook, Telegram, X).
 * One image per language: /s/<slug>/opengraph-image/en and /zh.
 * The published read is cached 60s and tagged site:<slug>, so a republish
 * refreshes the card; revalidate keeps the generated PNG equally fresh.
 */
export const revalidate = 60;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "";

export function generateImageMetadata() {
  return (["en", "zh"] as Lang[]).map((id) => ({ id, size, contentType, alt: "" }));
}

export default async function Image({ params, id }: { params: Promise<{ slug: string }>; id: Promise<string | number> }) {
  const { slug } = await params;
  const lang: Lang = (await id) === "zh" ? "zh" : "en";
  const doc = await getPublished(slug);
  if (!doc) notFound();
  const card = resolveCard(doc, lang, siteUrl(slug, "en"));
  return new ImageResponse(<OgCardView card={card} />, { ...size, headers: { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" } });
}
