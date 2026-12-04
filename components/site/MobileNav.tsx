"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Lang } from "@/lib/types";
import { st } from "@/lib/siteText";

export interface NavLink {
  href: string;
  label: string;
}

interface Props {
  links: NavLink[];
  lang: Lang;
  /** builder preview: shown but never opens and takes no focus, so it is not a focus trap */
  inert?: boolean;
}

/** Section menu for narrow screens; the desktop nav is hidden below 900px (container query). */
export default function MobileNav({ links, lang, inert }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isOpen = open && !inert;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [isOpen]);

  if (links.length === 0) return null;

  return (
    <div className="s-mnav" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="s-mnav-btn"
        aria-expanded={isOpen}
        aria-controls={panelId}
        aria-label={st(isOpen ? "closeMenu" : "menu", lang)}
        tabIndex={inert ? -1 : undefined}
        onClick={() => !inert && setOpen((o) => !o)}
      >
        <span className="s-mnav-icon" aria-hidden="true" data-open={isOpen ? "" : undefined}>
          <span />
          <span />
          <span />
        </span>
      </button>
      <nav id={panelId} className="s-mnav-panel" aria-label={st("menu", lang)} hidden={!isOpen}>
        <ul>
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} onClick={() => setOpen(false)}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
