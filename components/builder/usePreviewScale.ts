"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** Desktop preview renders the site at this virtual width (or wider, if there is room) and scales it to fit. */
export const DESKTOP_W = 1200;

/** Scale for a desktop preview laid out at max(DESKTOP_W, avail) and shown in `avail` pixels. */
export function previewScale(avail: number, enabled: boolean) {
  const scaled = enabled && avail > 0;
  const vw = scaled ? Math.max(DESKTOP_W, avail) : 0;
  const scale = scaled ? avail / vw : 1;
  return { scaled, vw, scale, zoom: Math.round(scale * 100) };
}

/**
 * Desktop preview: lay the site out at a real desktop width, then scale it down to the canvas column.
 * `enabled` is false on phones and for the phone device preview. `whatsapp` and `chatOn` are the doc
 * values that add or remove the floating buttons.
 */
export function usePreviewScale(enabled: boolean, whatsapp: string, chatOn: boolean | undefined) {
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ avail: 0, h: 0 });
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const frame = frameRef.current;
    if (!stage || !frame) return;
    const measure = () => setFit((f) => (f.avail === stage.clientWidth && f.h === frame.offsetHeight ? f : { avail: stage.clientWidth, h: frame.offsetHeight }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    ro.observe(frame);
    return () => ro.disconnect();
  }, []);
  const { scaled, vw, scale, zoom } = previewScale(fit.avail, enabled);
  // Sticky positioning is resolved in unscaled units under a transform, so in the scaled desktop preview
  // the floating buttons (chat, WhatsApp) are placed from measured geometry instead: bottom-right of the
  // visible part of the page, never outside the frame.
  useEffect(() => {
    const frame = frameRef.current;
    const canvas = frame?.closest<HTMLElement>(".bld-canvas");
    if (!frame || !canvas || !scaled) return;
    let raf = 0;
    let watched: Element | null = null;
    const place = () => {
      raf = 0;
      const site = frame.querySelector<HTMLElement>(".site");
      const float = frame.querySelector<HTMLElement>(".s-float");
      if (!site || !float) return;
      if (float !== watched) {
        if (watched) ro.unobserve(watched);
        ro.observe(float);
        watched = float;
      }
      const gap = 18;
      const sr = site.getBoundingClientRect();
      const visBottom = Math.min(canvas.getBoundingClientRect().bottom, sr.bottom);
      const max = site.offsetHeight - float.offsetHeight - gap;
      const top = Math.max(0, Math.min(max, (visBottom - sr.top) / scale - float.offsetHeight - gap));
      frame.style.setProperty("--pv-float-top", `${Math.round(top)}px`);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(place);
    };
    const ro = new ResizeObserver(queue);
    ro.observe(frame);
    ro.observe(canvas);
    canvas.addEventListener("scroll", queue, { passive: true });
    place();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("scroll", queue);
      frame.style.removeProperty("--pv-float-top");
    };
  }, [scaled, scale, whatsapp, chatOn]);
  return { stageRef, frameRef, fit, scaled, vw, scale, zoom };
}
