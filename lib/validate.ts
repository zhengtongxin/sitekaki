import { BLOCK_MAP } from "./blocks";
import { sanitizeData } from "./sanitize";
import { ChatConfig, SiteDoc, Theme, THEME_FONTS, THEME_HEROES, THEME_RADII } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Checks the shape of a site document sent by the builder before it is stored. */
export function parseDoc(input: any): SiteDoc | null {
  if (!input || typeof input !== "object") return null;
  const { name, theme, blocks } = input;
  if (!name || typeof name.en !== "string" || typeof name.zh !== "string") return null;
  if (!theme || !/^#[0-9a-fA-F]{6}$/.test(theme.primary)) return null;
  if (!Array.isArray(blocks) || blocks.length > 60) return null;
  for (const b of blocks) {
    if (!b || typeof b.id !== "string" || !/^[\w-]{1,24}$/.test(b.id) || !BLOCK_MAP[b.type as keyof typeof BLOCK_MAP]) return null;
    if (!b.data || typeof b.data !== "object") return null;
  }
  if (JSON.stringify(input).length > 400_000) return null;
  return {
    name: { en: name.en.slice(0, 80), zh: name.zh.slice(0, 80) },
    theme: parseTheme(theme),
    whatsapp: String(input.whatsapp ?? "").replace(/\D/g, "").slice(0, 15),
    ...(input.whatsappMsg
      ? { whatsappMsg: { en: String(input.whatsappMsg.en ?? "").slice(0, 300), zh: String(input.whatsappMsg.zh ?? "").slice(0, 300) } }
      : {}),
    demo: !!input.demo,
    ...(input.kind === "personal" ? { kind: "personal" as const } : {}),
    // `hidden` is kept only when strictly true, so visible sections stay exactly as before.
    blocks: blocks.map((b: any) => ({
      id: b.id,
      type: b.type,
      data: sanitizeData(BLOCK_MAP[b.type as keyof typeof BLOCK_MAP].fields, b.data),
      ...(b.hidden === true ? { hidden: true as const } : {}),
    })),
    ...(input.chat ? { chat: parseChat(input.chat) } : {}),
  };
}

/** Keeps only whitelisted style values; anything unknown is dropped so the site falls back to its default look. */
function parseTheme(t: any): Theme {
  const out: Theme = { primary: t.primary, dark: !!t.dark };
  if ((THEME_FONTS as readonly unknown[]).includes(t.font)) out.font = t.font;
  if ((THEME_RADII as readonly unknown[]).includes(t.radius)) out.radius = t.radius;
  if ((THEME_HEROES as readonly unknown[]).includes(t.hero)) out.hero = t.hero;
  return out;
}

function parseChat(c: any): ChatConfig {
  const notes = Array.isArray(c?.notes) ? c.notes.slice(0, 40) : [];
  return {
    enabled: !!c?.enabled,
    greeting: { en: String(c?.greeting?.en ?? "").slice(0, 200), zh: String(c?.greeting?.zh ?? "").slice(0, 200) },
    notes: notes.map((n: any) => ({
      id: String(n?.id ?? "").slice(0, 20),
      title: String(n?.title ?? "").slice(0, 120),
      body: String(n?.body ?? "").slice(0, 4000),
    })),
  };
}

/** Only http(s) links and same-site paths are allowed as image or map links. */
/** Links a person puts on their own page: websites, email and phone. */
export const linkUrl = (u: unknown): string => {
  const s = String(u ?? "").trim();
  if (/["'<>\\\s]/.test(s)) return "";
  if (/^(https?:\/\/|mailto:|tel:)/i.test(s)) return s;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return `mailto:${s}`;
  return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s) ? `https://${s}` : "";
};

/**
 * Quotes, brackets, backslashes and spaces are refused too: these links are
 * also placed inside a CSS url("…"), where such characters could end it early.
 */
export const safeUrl = (u: unknown): string => {
  const s = String(u ?? "").trim();
  return /^(https?:\/\/|\/(?!\/))/i.test(s) && !/["'()\\<>\s]/.test(s) ? s : "";
};

/** An email address safe to place after mailto:, or "" when it is not one. */
export const safeEmail = (u: unknown): string => {
  const s = String(u ?? "").trim();
  return /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(s) ? s : "";
};
