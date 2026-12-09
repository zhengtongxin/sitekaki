import type { Metadata, Viewport } from "next";
// Only the shared base here: published sites (/s/[slug]) load site.css from their own layout, and owner
// routes load globals.css + site.css + status.css from theirs (login, reset, builder layouts; app/page.tsx).
import "./base.css";

export const metadata: Metadata = {
  title: "SiteKaki — AI website builder for small businesses and individuals",
  description: "Describe your business or paste your CV. AI builds a bilingual website with a chat assistant built in.",
};

// Tenant pages (/s/[slug]) set their own title as a plain string, so no title template is used here:
// a "%s · SiteKaki" template would add a SiteKaki suffix to every published site.
// No themeColor or theme script here: those belong to owner routes (app/_owner/theme.tsx) and published
// sites set their own themeColor (app/s/[slug]/page.tsx).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
