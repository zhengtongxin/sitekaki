import { Lang, SiteDoc } from "./types";
import { visibleDoc } from "./visible";

/*
 * Pure helpers for the generated share card (1200x630). ImageResponse ships
 * only a Latin font and the app never fetches fonts, so text is shown only
 * when every character is covered; otherwise the English text is used, and
 * failing that a neutral card with just the colour and the web address.
 */

const DEFAULT_PRIMARY = "#2563eb";
const DARK_BG = "#111418";

/** True when every character is in the bundled Latin font's reach: ASCII, Latin-1, and common punctuation. */
export function isLatinSafe(s: string): boolean {
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    const ok =
      c === 0x0a ||
      (c >= 0x20 && c <= 0x7e) ||
      (c >= 0xa0 && c <= 0xff) ||
      (c >= 0x2010 && c <= 0x2027) ||
      (c >= 0x2030 && c <= 0x203a) ||
      c === 0x20ac ||
      c === 0x2122;
    if (!ok) return false;
  }
  return true;
}

/** The text in the requested language if fully covered, else the English text if covered, else "". */
export function coveredText(v: { en?: string; zh?: string } | string | undefined, lang: Lang): string {
  if (!v) return "";
  const get = (l: Lang) => (typeof v === "string" ? v : (v[l] ?? "")).trim();
  const wanted = get(lang);
  if (wanted && isLatinSafe(wanted)) return wanted;
  const en = get("en");
  return en && isLatinSafe(en) ? en : "";
}

/** First non-empty line, collapsed whitespace, cut to `max` characters with an ellipsis. */
export function firstLine(s: string, max = 140): string {
  const line = (s.split(/\r?\n/).find((l) => l.trim()) ?? "").replace(/\s+/g, " ").trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:]+$/, "") + "…";
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Text colour that meets WCAG AA (4.5:1) on `bg`; same rule as the published site. */
export function readableOn(bg: string): string {
  const hex = /^#[0-9a-fA-F]{6}$/.test(bg) ? bg : DEFAULT_PRIMARY;
  if (contrast(hex, "#ffffff") >= 4.5) return "#ffffff";
  if (contrast(hex, "#111418") >= 4.5) return "#111418";
  return "#000000";
}

export interface OgCard {
  /** "text" shows name and subtitle; "neutral" shows only the colour and the address. */
  kind: "text" | "neutral";
  name: string;
  subtitle: string;
  /** Card background. */
  bg: string;
  /** Readable text colour on `bg`. */
  fg: string;
  /** Accent stripe colour (the owner's primary). */
  accent: string;
  dark: boolean;
  /** Web address without scheme, e.g. "tembusu.example.com". */
  address: string;
}

/** Decides everything the card shows. `url` is the site's public address. */
export function resolveCard(doc: SiteDoc, lang: Lang, url: string): OgCard {
  const primary = /^#[0-9a-fA-F]{6}$/.test(doc.theme.primary) ? doc.theme.primary : DEFAULT_PRIMARY;
  const dark = !!doc.theme.dark;
  const bg = dark ? DARK_BG : primary;
  const address = url.replace(/^https?:\/\//i, "").replace(/\?.*$/, "").replace(/\/+$/, "");
  const base = { bg, fg: readableOn(bg), accent: primary, dark, address };

  const name = coveredText(doc.name, lang);
  if (!name) return { ...base, kind: "neutral", name: "", subtitle: "" };

  // Only what visitors can see: a hidden hero or about section must not supply the subtitle.
  const shown = visibleDoc(doc);
  const hero = shown.blocks.find((b) => b.type === "hero");
  let subtitle = hero ? coveredText(hero.data.subtitle, lang) : "";
  if (!subtitle) {
    const about = shown.blocks.find((b) => b.type === "about");
    subtitle = about ? coveredText(about.data.body, lang) : "";
  }
  return { ...base, kind: "text", name: firstLine(name, 60), subtitle: firstLine(subtitle, 110) };
}
