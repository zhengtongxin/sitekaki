/** Builder-only UI strings ({ en, zh }) and the editor's tab ids. App-wide strings live in lib/ui.ts. */
import { MAX_BLOCKS } from "./docOps";

export const PUB_ERR = {
  failed: { en: "Publishing failed. Check your connection and try again.", zh: "发布失败，请检查网络后重试。" },
  invalid: { en: "Your draft is no longer valid for publishing. Review your sections and try again.", zh: "草稿已不符合发布要求，请检查各区块后重试。" },
};
export type PubErr = keyof typeof PUB_ERR;

export const HIST = {
  undo: { en: "Undo", zh: "撤销" },
  redo: { en: "Redo", zh: "重做" },
  undoKey: { en: "Undo (Ctrl+Z)", zh: "撤销 (Ctrl+Z)" },
  redoKey: { en: "Redo (Ctrl+Shift+Z)", zh: "重做 (Ctrl+Shift+Z)" },
};

export const FULL = { en: `A page can have at most ${MAX_BLOCKS} sections. Remove one to add another.`, zh: `每个页面最多 ${MAX_BLOCKS} 个区块，请先删除一个再添加。` };

export const MORE = { more: { en: "More", zh: "更多" }, uiLang: { en: "Interface language", zh: "界面语言" } };
export const DEVICE_LABEL = { en: "Preview device", zh: "预览设备" };
export const ZOOM_LABEL = { en: "Desktop preview shown at", zh: "电脑预览缩放至" };

export const MOB = {
  nav: { en: "Editor sections", zh: "编辑器分区" },
  page: { en: "Page", zh: "页面" },
  add: { en: "Add", zh: "添加" },
  edit: { en: "Edit", zh: "编辑" },
  ai: { en: "AI", zh: "AI" },
  addHint: { en: "Tap a section to add it to the end of your page.", zh: "点按一个区块，即可添加到页面末尾。" },
  actions: { en: "Section actions", zh: "区块操作" },
  deselect: { en: "Deselect", zh: "取消选择" },
  settings: { en: "Site settings", zh: "网站设置" },
  insertHint: { en: "Tap a section to insert it at position", zh: "点按一个区块，插入到第" },
  insertHintEnd: { en: ".", zh: " 个位置。" },
  insertCancel: { en: "Add to the end instead", zh: "改为添加到末尾" },
};

/** Live-region announcements for section actions. */
export const SAY = {
  up: { en: "Moved {x} up", zh: "已将{x}上移" },
  down: { en: "Moved {x} down", zh: "已将{x}下移" },
  removed: { en: "Removed {x}", zh: "已删除{x}" },
  added: { en: "Added {x}", zh: "已添加{x}" },
  layout: { en: "Added a typical layout: 4 sections", zh: "已添加常见布局：4 个区块" },
};

/** Right-panel tabs (desktop) and the phone bottom bar. */
export const TABS = ["build", "ai", "edit"] as const;
export type Tab = (typeof TABS)[number];
export const MTABS = ["page", "add", "edit", "ai"] as const;
export type MTab = (typeof MTABS)[number];
