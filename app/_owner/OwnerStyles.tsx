"use client";

import dynamic from "next/dynamic";

// Loads globals.css + site.css + status.css only when it renders. Used by the boundary pages:
// app/not-found.tsx, app/error.tsx, app/s/[slug]/not-found.tsx and app/global-error.tsx (which, as
// before, gets these sheets under its own .status-bare fallbacks). A static CSS import in those files
// makes Next preload owner CSS on EVERY page, published sites included, because each boundary's
// stylesheets ship with the tree. next/dynamic in a client module keeps the CSS out of the static
// graph and still renders it as a stylesheet link during SSR (no flash).
const OwnerCss = dynamic(() => import("./css"));

export default function OwnerStyles({ children }: { children: React.ReactNode }) {
  return <OwnerCss>{children}</OwnerCss>;
}
