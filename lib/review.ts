import "server-only";
import { generateText } from "ai";
import type { Issue } from "./check";
import { looseJson, MODEL, view } from "./copilot";
import { SiteDoc } from "./types";
import { visibleDoc } from "./visible";

/**
 * The AI reads the whole site the way a customer would and reports what a
 * fixed rule cannot see: the two languages disagreeing, sections that
 * contradict each other, claims that need the owner's confirmation.
 */
export async function reviewSite(full: SiteDoc): Promise<Issue[]> {
  // Only what visitors will see: hidden sections are not read, so no findings about content nobody can see.
  const doc = visibleDoc(full);
  const { text } = await generateText({
    model: MODEL,
    instructions: `${
      doc.kind === "personal"
        ? "You check one person's own website (a profile, CV or portfolio) just before it goes live. Read it as a careful recruiter or client would and report real problems only. For point 2, the claims to confirm are job titles, employers, dates, degrees, awards, numbers and results. For point 3, look for dates that overlap or do not add up. Also report private details that are risky to publish: a home address, NRIC or passport number, date of birth."
        : "You check a small Singapore business's website just before it goes live. Read it as a careful customer would and report real problems only."
    }

Report at most 6, in this order of importance:
1. Facts that differ between the English and the Chinese text of the same field (a price, time, day, address, phone number, name).
2. Claims a customer could hold the business to and that the owner should confirm are true: awards, "best", "cheapest", "No. 1", certifications such as halal-certified, licensed or accredited, ratings and review counts, guarantees. Always report these when present; one item may cover several claims in the same sentence.
3. Sections that contradict each other (opening hours against the timetable, a price stated two ways, different phone numbers).
4. Something a customer of this kind of business clearly needs and cannot find anywhere on the site (for example a class studio with no timetable).
5. Wording that is broken, cut off or would confuse a customer.

Do NOT report any of these, they are checked separately: sample or placeholder text, text in [brackets], missing translations, missing prices, missing photos, missing PayNow number or QR code, missing contact details, empty sections. Do not report style preferences. Do not invent a problem: if the site is fine, return an empty list.

Write for a shop owner who is not technical: never mention field names, ids or JSON. Quote the exact words or numbers in question.

About "fix": when two versions disagree, or a claim needs confirming, you cannot know the truth, so the instruction must tell the editor to ask the owner which is correct (or whether the claim is true and can be shown) before changing anything.

Answer with JSON only:
{"issues":[{"id":"<section id, or empty if site-wide>","en":"<the problem in one short plain sentence, quoting the exact words or numbers>","zh":"<the same in Simplified Chinese>","fix":"<one instruction in English telling an AI editor what to change, or an empty string when only the owner knows the right answer>"}]}

The website:
${JSON.stringify(view(doc))}`,
    messages: [{ role: "user", content: "Check this site." }],
    maxOutputTokens: 4000,
    temperature: 0.1,
    timeout: 40000,
  });
  const out = looseJson(text);
  if (!out || !Array.isArray(out.issues)) throw new Error("unreadable review: " + text.slice(0, 200));
  const ids = new Set(doc.blocks.map((b) => b.id));
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  return out.issues
    .slice(0, 6)
    .map((raw: Record<string, unknown>, i: number): Issue | null => {
      const en = str(raw?.en, 300);
      if (!en) return null;
      const id = str(raw?.id, 40);
      const fix = str(raw?.fix, 400);
      return { key: `ai-${i}`, level: "should", ai: true, text: { en, zh: str(raw?.zh, 300) || en }, ...(ids.has(id) ? { blockId: id } : {}), ...(fix ? { fix } : {}) };
    })
    .filter((x: Issue | null): x is Issue => !!x);
}
