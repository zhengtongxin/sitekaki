export type Lang = "en" | "zh";
export const LANGS: Lang[] = ["en", "zh"];

/** A piece of text the owner writes once per language. */
export type L = { en: string; zh: string };

export type BlockType =
  | "hero"
  | "about"
  | "services"
  | "team"
  | "reviews"
  | "gallery"
  | "hours"
  | "contact"
  | "legal"
  | "announce"
  | "offer"
  | "trust"
  | "faq"
  | "locations"
  | "timetable"
  | "payment"
  | "links"
  | "experience"
  | "projects"
  | "skills"
  | "posts";

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Block {
  id: string;
  type: BlockType;
  data: Record<string, any>;
  /** Kept in the draft but left off the published site (see lib/visible.ts). Absent means visible. */
  hidden?: true;
}

export type ThemeFont = "sans" | "serif" | "rounded";
export type ThemeRadius = "sharp" | "soft" | "round";
export type ThemeHero = "wash" | "solid" | "plain";

/** How a site looks. Fields after `dark` are optional; missing means today's default (sans, soft, wash). */
export interface Theme {
  primary: string;
  dark: boolean;
  font?: ThemeFont;
  radius?: ThemeRadius;
  hero?: ThemeHero;
}

export const THEME_FONTS: readonly ThemeFont[] = ["sans", "serif", "rounded"];
export const THEME_RADII: readonly ThemeRadius[] = ["sharp", "soft", "round"];
export const THEME_HEROES: readonly ThemeHero[] = ["wash", "solid", "plain"];

/** Extra facts the AI assistant may use, beyond what is on the page. */
export interface ChatNote {
  id: string;
  title: string;
  body: string;
}

export interface ChatConfig {
  enabled: boolean;
  greeting: L;
  notes: ChatNote[];
}

export const defaultChat = (): ChatConfig => ({
  enabled: false,
  greeting: { en: "Hi! Ask me anything about us.", zh: "您好！有什么想了解的，尽管问我。" },
  notes: [],
});

/** Everything that describes how a site looks and reads. */
export interface SiteDoc {
  name: L;
  theme: Theme;
  whatsapp: string;
  /** Text already typed for the customer when WhatsApp opens. */
  whatsappMsg?: L;
  demo: boolean;
  /** "personal" is one person's own site (profile, CV, portfolio); anything else is a business. */
  kind?: "business" | "personal";
  blocks: Block[];
  chat?: ChatConfig;
}

export interface ChatLog {
  id: string;
  question: string;
  answer: string;
  answered: boolean;
  lang: Lang;
  createdAt: string;
}

export interface Site {
  slug: string;
  draft: SiteDoc;
  published: SiteDoc | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Lead {
  id: string;
  slug: string;
  name: string;
  contact: string;
  message: string;
  lang: Lang;
  createdAt: string;
}

export const pick = (v: L | string | undefined, lang: Lang): string => {
  if (!v) return "";
  if (typeof v === "string") return v;
  return v[lang] || v.en || v.zh || "";
};

/** WhatsApp chat link, with a message already typed when one is given. */
export const waLink = (number: string, msg?: string): string =>
  `https://wa.me/${number}${msg?.trim() ? `?text=${encodeURIComponent(msg.trim())}` : ""}`;

export const newId = () =>
  (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)).replace(/-/g, "").slice(0, 10);

export const RESERVED_SLUGS = ["www", "app", "api", "admin", "builder", "s", "static"];
export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/;

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
