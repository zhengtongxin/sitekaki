import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./site.css";
import "./status.css";

export const metadata: Metadata = {
  title: "SiteKaki — AI website builder for small businesses and individuals",
  description: "Describe your business or paste your CV. AI builds a bilingual website with a chat assistant built in.",
};

// Tenant pages (/s/[slug]) set their own title as a plain string, so no title template is used here:
// a "%s · SiteKaki" template would add a SiteKaki suffix to every published site.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0e13" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
