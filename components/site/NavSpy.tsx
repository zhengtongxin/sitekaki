"use client";

import { useEffect, useRef } from "react";

/**
 * Header behaviour that needs the browser, in one IntersectionObserver / ResizeObserver pair (no scroll listeners):
 *  - marks the nav link of the section in view with aria-current="true" (header and phone menu)
 *  - sets data-scrolled on the header once the page has moved (soft shadow)
 *  - sets data-nav="collapsed" on the header when the desktop links do not fit on one line,
 *    so they sit behind the menu button instead of wrapping
 *  - publishes the real header height as --s-head-h for scroll-margin-top
 * `inert` (builder preview): highlight and shadow are skipped; only the layout measuring runs.
 */
export default function NavSpy({ inert }: { inert?: boolean }) {
  const sentinel = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const mark = sentinel.current;
    const root = mark?.closest<HTMLElement>(".site");
    const header = root?.querySelector<HTMLElement>(".s-header");
    if (!mark || !root || !header) return;
    const row = header.querySelector<HTMLElement>(".s-header-in");
    const nav = header.querySelector<HTMLElement>(".s-dnav");
    const brand = header.querySelector<HTMLElement>(".s-brand");
    const lang = header.querySelector<HTMLElement>(".s-lang");

    const measure = () => {
      root.style.setProperty("--s-head-h", `${header.offsetHeight}px`);
      if (!row || !nav || !brand || !lang) return;
      const cs = getComputedStyle(row);
      const avail = row.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const gap = parseFloat(cs.columnGap) || 0;
      // the nav stays laid out (just hidden) when collapsed, so its natural width is always measurable
      const need = brand.scrollWidth + nav.scrollWidth + lang.offsetWidth + gap * 2;
      header.dataset.nav = need > avail ? "collapsed" : "";
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(row ?? header);
    document.fonts?.ready.then(measure).catch(() => {});

    if (inert) return () => ro.disconnect();

    const io = new IntersectionObserver(([e]) => {
      if (e) header.toggleAttribute("data-scrolled", !e.isIntersecting);
    });
    io.observe(mark);

    const links = new Map<string, HTMLAnchorElement[]>();
    header.querySelectorAll<HTMLAnchorElement>('a[href^="#b-"]').forEach((a) => {
      const id = a.getAttribute("href")!.slice(1);
      links.set(id, [...(links.get(id) ?? []), a]);
    });
    const sections = [...links.keys()].map((id) => document.getElementById(id)).filter((x): x is HTMLElement => !!x);
    const seen = new Set<string>();
    const paint = () => {
      const current = sections.find((s) => seen.has(s.id))?.id;
      links.forEach((as, id) => as.forEach((a) => (id === current ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"))));
    };
    const top = header.offsetHeight + 8;
    const so = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id)));
        paint();
      },
      // a band just under the header, covering the upper 40% of the viewport
      { rootMargin: `-${top}px 0px -60% 0px` },
    );
    sections.forEach((s) => so.observe(s));

    return () => {
      ro.disconnect();
      io.disconnect();
      so.disconnect();
      links.forEach((as) => as.forEach((a) => a.removeAttribute("aria-current")));
      header.removeAttribute("data-scrolled");
    };
  }, [inert]);

  return <span ref={sentinel} className="s-sentinel" aria-hidden="true" />;
}
