import { checkSite, Issue } from "./check";
import { L, Site } from "./types";

export interface HealthItem {
  key: "reach" | "sample" | "lang" | "notes" | "details" | "publish";
  done: boolean;
  label: L;
}

export interface SiteHealth {
  items: HealthItem[];
  done: number;
  total: number;
  /** every item done: ready and live with nothing unpublished */
  ready: boolean;
}

const has = (issues: Issue[], test: (key: string) => boolean) => issues.some((i) => test(i.key));

/**
 * A short "what is left before this site is ready" checklist (at most 5 items).
 * Contact, sample text, translations and blank details come from checkSite, so its rules live in one place.
 * The fifth slot is the assistant's notes when the chat is on, otherwise blank prices/photos/lists.
 */
export function siteHealth(site: Pick<Site, "draft" | "published">): SiteHealth {
  const { draft, published } = site;
  const issues = checkSite(draft);
  const items: HealthItem[] = [
    { key: "reach", done: !has(issues, (k) => k === "reach"), label: { en: "Has a way to contact you", zh: "访客有联系您的方式" } },
    { key: "sample", done: !has(issues, (k) => k.startsWith("sample-") || k.startsWith("bracket-")), label: { en: "No sample text left", zh: "没有残留的示例文字" } },
    { key: "lang", done: !has(issues, (k) => k === "lang"), label: { en: "Both languages filled in", zh: "中英文都已填写" } },
  ];
  if (draft.chat?.enabled) {
    items.push({ key: "notes", done: (draft.chat.notes ?? []).some((n) => n.body.trim() || n.title.trim()), label: { en: "Assistant has notes", zh: "助手已有备注" } });
  } else {
    items.push({ key: "details", done: !has(issues, (k) => /^(empty|price|photo|paynow)-/.test(k)), label: { en: "Prices, photos and lists filled in", zh: "价格、照片和列表已补全" } });
  }
  const live = !!published;
  const dirty = live && JSON.stringify(published) !== JSON.stringify(draft);
  items.push({ key: "publish", done: live && !dirty, label: dirty ? { en: "Latest changes published", zh: "最新修改已发布" } : { en: "Published", zh: "已发布" } });

  const done = items.filter((i) => i.done).length;
  return { items, done, total: items.length, ready: done === items.length };
}
