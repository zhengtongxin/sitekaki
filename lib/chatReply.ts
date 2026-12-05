import type { Lang } from "./types";

export interface Reply {
  reply: string;
  /** false when the site's information did not cover the question */
  answered: boolean;
  /** contact details the visitor gave so the business can follow up */
  lead?: { name: string; contact: string; message: string };
}

const MARKER = /^(ANSWERED|UNANSWERED)$/;
const LEAD = /^LEAD:/;
const EMAIL = /[^\s@<>"',;:()]+@[^\s@<>"',;:()]+\.[^\s@<>"',;:()]+/g;

/** Join digits split by spaces, dashes, dots or brackets, so "+65 9123-4567" reads as "+6591234567". */
const joinDigits = (s: string) => s.replace(/(?<=\d)[\s\-.()]+(?=\d)/g, "");

/**
 * True when the lead's contact is something the visitor actually typed: one of its email
 * addresses, or a run of 7+ digits (allowing
 * for a country code on one side only). A contact the model invented, or one planted in the
 * site's content, does not appear in what the visitor wrote and is refused.
 */
export function contactFromVisitor(contact: string, visitorText: string): boolean {
  const seen = visitorText.toLowerCase();
  const emails = contact.toLowerCase().match(EMAIL) ?? [];
  if (emails.some((e) => seen.includes(e.replace(/[.]+$/, "")))) return true;
  // Either side may carry a country code the other lacks (+65 9123 4567 vs 91234567).
  const seen7 = joinDigits(visitorText).match(/\d{7,}/g) ?? [];
  const runs = joinDigits(contact).match(/\d{7,}/g) ?? [];
  return runs.some((r) => seen7.some((v) => r.includes(v) || v.includes(r)));
}

/**
 * Turns the model's raw output into the visitor's reply. Marker lines (ANSWERED, UNANSWERED,
 * LEAD: ...) are removed wherever they sit, so none ever reaches the visitor.
 */
export function parseReply(text: string, lang: Lang, visitorText: string): Reply {
  let answered: boolean | undefined;
  let lead: Reply["lead"];
  const kept: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    const m = t.match(MARKER);
    if (m) {
      answered ??= m[1] === "ANSWERED";
      continue;
    }
    if (LEAD.test(t)) {
      if (!lead) lead = readLead(t.slice(5), visitorText);
      continue;
    }
    kept.push(line);
  }
  const reply = kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!reply) {
    return {
      reply: lang === "zh" ? "抱歉，我暂时无法回答。请直接联系我们。" : "Sorry, I can't answer that right now. Please contact us directly.",
      answered: false,
    };
  }
  return { reply, answered: answered ?? true, ...(lead ? { lead } : {}) };
}

function readLead(raw: string, visitorText: string): Reply["lead"] {
  const json = raw.match(/\{.*\}/)?.[0];
  if (!json) return undefined;
  try {
    const j = JSON.parse(json);
    const name = String(j?.name ?? "").trim().slice(0, 120);
    const contact = String(j?.contact ?? "").trim().slice(0, 160);
    if (!name || !contact || !contactFromVisitor(contact, visitorText)) return undefined;
    return { name, contact, message: String(j?.message ?? "").trim().slice(0, 1000) };
  } catch {
    // a malformed line just means no enquiry is recorded
    return undefined;
  }
}
