import type { MetadataRoute } from "next";
import { platformOrigin } from "@/lib/siteUrl";

/**
 * Served on the platform domain and on every site subdomain (proxy.ts lets
 * /robots.txt through). Pointing each subdomain at the platform sitemap is what
 * lets that one sitemap list URLs on other hosts.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/builder", "/api", "/login", "/reset", "/auth"] },
    sitemap: `${platformOrigin()}/sitemap.xml`,
  };
}
