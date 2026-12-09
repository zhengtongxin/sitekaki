import type { Viewport } from "next";

// Owner-app theme (login, reset, dashboard, editor). Published sites (/s/*) must NOT get any of this:
// they carry their own colours, so the root layout only sets width/initial-scale.

/** Browser-bar colours: the light and dark owner page background (components/ThemeToggle.tsx BAR must match). */
export const ownerViewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#121419" },
  ],
};

// Applies the owner's stored theme (components/ThemeToggle.tsx, same key) before first paint, so a page
// never flashes the wrong theme. Rendered as the first child of each owner layout/page, so it sits at the
// top of <body> and runs (parser-blocking) before any owner content is painted. Allowed by the CSP in
// next.config.ts: script-src already permits inline scripts ('unsafe-inline', no nonce). Do not add a
// hash there: browsers ignore 'unsafe-inline' once a hash is listed, which would block Next.js's own scripts.
const THEME_SCRIPT = `try{var t=localStorage.getItem("sk-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export default function OwnerTheme() {
  return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
}
