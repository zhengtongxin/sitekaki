"use client";

// Owner-app stylesheets (same order as the owner route layouts) as a module that is only ever loaded
// through next/dynamic in ./OwnerStyles.tsx. Do not import this file statically.
import "../globals.css";
import "../site.css";
import "../status.css";

export default function OwnerCss({ children }: { children: React.ReactNode }) {
  return children;
}
