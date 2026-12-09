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
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#121419" },
  ],
};

// Applies the owner's stored theme (components/ThemeToggle.tsx, same key) before first paint, so a
// page never flashes the wrong theme. Allowed by the CSP in next.config.ts: script-src already permits
// inline scripts ('unsafe-inline', no nonce). Do not add a hash there: browsers ignore 'unsafe-inline'
// once a hash is listed, which would block Next.js's own inline scripts.
const THEME_SCRIPT = `try{var t=localStorage.getItem("sk-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
