import { BLOCK_MAP } from "./blocks";
import { Block, BlockType, L, SiteDoc } from "./types";
import { hiddenCount, visibleDoc } from "./visible";

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface Issue {
  key: string;
  /** must = customers would see something wrong; should = worth a look */
  level: "must" | "should";
  /** the section to show the owner, when the problem sits in one */
  blockId?: string;
  text: L;
  /** what to tell the AI builder so it fixes this, when it can help */
  fix?: string;
  /** true when the AI found it, false when a fixed rule did */
  ai?: boolean;
}

/** Fields whose starting sample wording must not go live. List fields are named by their item keys. */
const SAMPLE: Partial<Record<BlockType, string[]>> = {
  hero: ["title", "subtitle", "eyebrow"],
  about: ["body"],
  services: ["name", "desc"],
  team: ["name", "bio"],
  reviews: ["quote", "author"],
  hours: ["address"],
  legal: ["body"],
  announce: ["text"],
  offer: ["title", "body"],
  trust: ["name", "detail"],
  faq: ["a"],
  locations: ["address", "mrt", "hours"],
  timetable: ["name"],
  experience: ["role", "org", "desc"],
  projects: ["name", "desc"],
  skills: ["name"],
  posts: ["name"],
};

const isL = (v: any): v is L => !!v && typeof v === "object" && typeof v.en === "string" && typeof v.zh === "string";
const BRACKET = /\[[^\]\n]{2,}\]|［[^］\n]+］|【[^】\n]+】/;

/** Every piece of text in a section as [field name, value], lists included. */
function leaves(data: Record<string, any>): [string, string | L][] {
  const out: [string, string | L][] = [];
  const walk = (obj: Record<string, any>) => {
    for (const [k, v] of Object.entries(obj ?? {})) {
      if (k === "id") continue;
      if (typeof v === "string" || isL(v)) out.push([k, v]);
      else if (Array.isArray(v)) v.forEach((item) => item && typeof item === "object" && walk(item));
    }
  };
  walk(data);
  return out;
}

const en = (v: string | L) => (typeof v === "string" ? v : v.en).trim();
const label = (b: Block) => BLOCK_MAP[b.type].label;

/**
 * Problems a fixed rule can spot without the AI. Runs in the browser, instantly.
 * Hidden sections are not checked (visitors do not see them, so neither does the contact rule);
 * one "worth a look" line says how many there are, so the owner does not forget them.
 */
export function checkSite(draft: SiteDoc): Issue[] {
  const doc = visibleDoc(draft);
  const hidden = hiddenCount(draft);
  const out: Issue[] = [];
  let untranslated = 0;

  for (const b of doc.blocks) {
    const def = BLOCK_MAP[b.type];
    if (!def) continue;
    const name = label(b);
    const all = leaves(b.data);

    const keys = SAMPLE[b.type] ?? [];
    const defaults = new Set(leaves(def.create()).filter(([k]) => keys.includes(k)).map(([k, v]) => `${k}|${en(v)}`).filter((s) => !s.endsWith("|")));
    if (all.some(([k, v]) => defaults.has(`${k}|${en(v)}`))) {
      out.push({
        key: `sample-${b.id}`,
        level: "must",
        blockId: b.id,
        text: { en: `"${name.en}" still shows sample text`, zh: `“${name.zh}”仍显示示例文字` },
        fix: `The "${name.en}" section (id ${b.id}) still shows sample text. Ask me for the real details one question at a time and fill it in. If I have nothing for it, remove the section.`,
      });
    }

    if (all.some(([, v]) => (typeof v === "string" ? BRACKET.test(v) : BRACKET.test(v.en) || BRACKET.test(v.zh)))) {
      out.push({
        key: `bracket-${b.id}`,
        level: "must",
        blockId: b.id,
        text: { en: `"${name.en}" has a [bracket] waiting for a fact from you`, zh: `“${name.zh}”里有待您补充的［方括号］` },
        fix: `The "${name.en}" section (id ${b.id}) still has text in [brackets] that needs a real fact. Ask me for each one and fill it in.`,
      });
    }

    untranslated += all.filter(([, v]) => typeof v !== "string" && !!v.en.trim() !== !!v.zh.trim()).length;

    for (const f of def.fields) {
      if (f.kind !== "list") continue;
      const items: any[] = Array.isArray(b.data[f.key]) ? b.data[f.key] : [];
      if (!items.length && b.type !== "payment") {
        out.push({ key: `empty-${b.id}`, level: "should", blockId: b.id, text: { en: `"${name.en}" is empty`, zh: `“${name.zh}”是空的` } });
      }
      if (b.type === "services") {
        const n = items.filter((i) => !String(i?.price ?? "").trim()).length;
        if (n) out.push({ key: `price-${b.id}`, level: "should", blockId: b.id, text: { en: `${n} item${n > 1 ? "s" : ""} in "${name.en}" ${n > 1 ? "have" : "has"} no price`, zh: `“${name.zh}”中有 ${n} 项没有价格` } });
      }
      if (b.type === "gallery") {
        const n = items.filter((i) => !String(i?.url ?? "").trim()).length;
        if (n) out.push({ key: `photo-${b.id}`, level: "should", blockId: b.id, text: { en: `${n} photo${n > 1 ? "s are" : " is"} missing in "${name.en}"`, zh: `“${name.zh}”中缺少 ${n} 张照片` } });
      }
    }

    if (b.type === "payment" && !String(b.data.paynow ?? "").trim() && !String(b.data.qr ?? "").trim()) {
      out.push({ key: `paynow-${b.id}`, level: "should", blockId: b.id, text: { en: `"${name.en}" has no PayNow number or QR code`, zh: `“${name.zh}”没有 PayNow 号码或二维码` } });
    }
  }

  const reachable =
    !!doc.whatsapp.trim() ||
    doc.blocks.some(
      (b) =>
        b.type === "contact" ||
        (b.type === "links" && (b.data.items ?? []).some((i: any) => String(i?.url ?? "").trim())) ||
        (b.type === "locations" && (b.data.items ?? []).some((i: any) => String(i?.phone ?? "").trim() || String(i?.whatsapp ?? "").trim()))
    );
  if (!reachable) {
    out.unshift({
      key: "reach",
      level: "must",
      text: doc.kind === "personal" ? { en: "Visitors have no way to contact you", zh: "访客没有任何方式联系您" } : { en: "Customers have no way to contact you", zh: "顾客没有任何方式联系您" },
      fix: doc.kind === "personal" ? "Visitors have no way to contact me on this site. Add an enquiry form, and ask me which links (email, LinkedIn) I want to show." : "Customers have no way to contact me on this site. Ask me for my WhatsApp number and add an enquiry form.",
    });
  }

  if (untranslated) {
    out.push({
      key: "lang",
      level: "should",
      text: { en: `${untranslated} text${untranslated > 1 ? "s are" : " is"} missing in English or 中文`, zh: `有 ${untranslated} 处文字缺少英文或中文` },
      fix: "Fill in every missing 中文 or English text so both languages say the same thing.",
    });
  }

  if (hidden && !doc.blocks.length) {
    out.unshift({
      key: "allhidden",
      level: "must",
      text: { en: "Every section is hidden: visitors would see an empty page", zh: "所有区块都已隐藏：访客只会看到空白页面" },
    });
  } else if (hidden) {
    out.push({
      key: "hidden",
      level: "should",
      text: { en: `${hidden} section${hidden > 1 ? "s are" : " is"} hidden from visitors`, zh: `有 ${hidden} 个区块对访客隐藏` },
    });
  }

  return out.sort((a, b) => Number(b.level === "must") - Number(a.level === "must"));
}
