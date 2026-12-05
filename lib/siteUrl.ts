import { Lang, SiteDoc, pick } from "./types";
import { safeUrl } from "./validate";

/*
 * Public addresses of the platform and of each published site. Pure (no
 * server-only), and env is read on every call so tests can stub it.
 *
 * 1. ROOT_DOMAIN / NEXT_PUBLIC_ROOT_DOMAIN set (and not "localhost"):
 *    https://<slug>.<root>/ on the platform https://<root>
 * 2. else VERCEL_PROJECT_PRODUCTION_URL (Vercel's host, no scheme):
 *    https://<host>/s/<slug>
 * 3. else the local dev server: http://localhost:<PORT>/s/<slug>
 */

const rootDomain = (): string => (process.env.ROOT_DOMAIN || process.env.NEXT_PUBLIC_ROOT_DOMAIN || "").trim().toLowerCase();

const localOrigin = (): string => `http://localhost:${process.env.PORT || 3000}`;

/** Vercel's production host, without scheme or trailing slash, or "" when not on Vercel. */
const vercelHost = (): string =>
  (process.env.VERCEL_PROJECT_PRODUCTION_URL || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "")
    .toLowerCase();

/** Where the platform itself (builder, sitemap) is served, with no trailing slash. */
export function platformOrigin(): string {
  const root = rootDomain();
  if (root === "localhost") return localOrigin();
  if (root) return `https://${root}`;
  const host = vercelHost();
  return host ? `https://${host}` : localOrigin();
}

/** A published site's home page; ?lang=zh is added for the Chinese version. */
export function siteUrl(slug: string, lang: Lang = "en"): string {
  const root = rootDomain();
  const base = root && root !== "localhost" ? `https://${slug}.${root}/` : `${platformOrigin()}/s/${slug}`;
  return lang === "zh" ? `${base}?lang=zh` : base;
}

/** The hero's image (or photo) when it is an absolute https link, else "". */
export function heroImage(doc: SiteDoc): string {
  const hero = doc.blocks.find((b) => b.type === "hero");
  if (!hero) return "";
  const u = safeUrl(hero.data.image || hero.data.photo);
  return /^https:\/\//i.test(u) ? u : "";
}

/**
 * schema.org data for a site: LocalBusiness, or Person for a personal site.
 * Null for demo sites, which are not indexed.
 */
export function siteJsonLd(doc: SiteDoc, slug: string, lang: Lang): Record<string, string> | null {
  if (doc.demo) return null;
  const hero = doc.blocks.find((b) => b.type === "hero");
  const description = hero ? pick(hero.data.subtitle, lang) : "";
  const image = heroImage(doc);
  const digits = String(doc.whatsapp ?? "").replace(/\D/g, "");
  return {
    "@context": "https://schema.org",
    "@type": doc.kind === "personal" ? "Person" : "LocalBusiness",
    name: pick(doc.name, lang),
    url: siteUrl(slug, lang),
    ...(description ? { description } : {}),
    ...(image ? { image } : {}),
    ...(digits ? { telephone: `+${digits}` } : {}),
  };
}

/** JSON for an inline <script>: "<" is escaped so no value can close the tag. */
export const jsonLdScript = (data: unknown): string => JSON.stringify(data).replace(/</g, "\\u003c");
