import type { MetadataRoute } from "next";
import { listPublishedSlugs } from "@/lib/store";
import { siteUrl } from "@/lib/siteUrl";

/**
 * Built on every request. Without this the build would prerender the sitemap,
 * and the try/catch below would swallow the dynamic-usage bailout from the
 * cookie-reading store call, freezing an EMPTY sitemap into the build.
 */
export const dynamic = "force-dynamic";

/** One entry per published (non-demo) site. Never fails: a database error gives an empty sitemap. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const rows = await listPublishedSlugs();
    return rows.map((r) => ({ url: siteUrl(r.slug), lastModified: new Date(r.publishedAt) }));
  } catch (e) {
    console.error("sitemap: listing published sites failed, serving an empty sitemap:", e instanceof Error ? e.message : e);
    return [];
  }
}
