/** Builder-only UI strings ({ en, zh }) and the editor's tab ids. App-wide strings live in lib/ui.ts. */
import { MAX_BLOCKS } from "./docOps";

export const PUB_ERR = {
  failed: { en: "Publishing failed. Check your connection and try again.", zh: "发布失败，请检查网络后重试。" },
  invalid: { en: "Your draft can’t be published yet. Check your sections and try again.", zh: "草稿已不符合发布要求，请检查各区块后重试。" },
};
export type PubErr = keyof typeof PUB_ERR;

export const HIST = {
  undo: { en: "Undo", zh: "撤销" },
  redo: { en: "Redo", zh: "重做" },
  undoKey: { en: "Undo (Ctrl+Z)", zh: "撤销（Ctrl+Z）" },
  redoKey: { en: "Redo (Ctrl+Shift+Z)", zh: "重做（Ctrl+Shift+Z）" },
};

export const FULL = { en: `A page can have at most ${MAX_BLOCKS} sections. Remove one to add another.`, zh: `每个页面最多 ${MAX_BLOCKS} 个区块，请先移除一个再添加。` };

export const MORE = { more: { en: "More", zh: "更多" }, uiLang: { en: "Interface language", zh: "界面语言" } };
export const DEVICE_LABEL = { en: "Preview device", zh: "预览设备" };
export const ZOOM_LABEL = { en: "Desktop preview shown at", zh: "电脑预览缩放至" };

export const MOB = {
  nav: { en: "Editor tabs", zh: "编辑器标签页" },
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
  removed: { en: "Removed {x}", zh: "已移除{x}" },
  added: { en: "Added {x}", zh: "已添加{x}" },
  layout: { en: "Added a typical layout: 4 sections", zh: "已添加常见布局：4 个区块" },
  hidden: { en: "Hid {x}. Visitors will not see it.", zh: "已隐藏{x}，访客将看不到它。" },
  shown: { en: "{x} is visible again", zh: "{x}已重新显示" },
};

/** Hide/show a section (kept in the draft, left off the published site). */
export const HIDE = {
  hide: { en: "Hide from visitors", zh: "对访客隐藏" },
  show: { en: "Show to visitors", zh: "对访客显示" },
  badge: { en: "Hidden — visitors will not see this", zh: "已隐藏 — 访客看不到此区块" },
};

/** Right-panel tabs (desktop) and the phone bottom bar. */
export const TABS = ["build", "ai", "edit"] as const;
export type Tab = (typeof TABS)[number];
export const MTABS = ["page", "add", "edit", "ai"] as const;
export type MTab = (typeof MTABS)[number];

/** Chatbot tab: guided setup (turn it on, what it knows, try it). */
export const CB = {
  step: { en: "Step", zh: "第" },
  stepOf: { en: "of 3", zh: "步，共 3 步" },
  s1: { en: "Turn it on", zh: "开启助手" },
  s2: { en: "What it knows", zh: "它知道什么" },
  s3: { en: "Try it", zh: "试一试" },
  on: { en: "On", zh: "已开启" },
  off: { en: "Off", zh: "未开启" },
  switchLabel: { en: "Chat assistant on your site", zh: "网站上的聊天助手" },
  onLine: { en: "Visitors see an “Ask us” button. It opens a chat that answers from your page and notes, in English and 中文.", zh: "访客会看到“问问我们”按钮，打开后可用英文或中文提问，助手根据您的页面和备注回答。" },
  offLine: { en: "Off: visitors don’t see a chat button. You can still prepare notes below.", zh: "未开启：访客看不到聊天按钮。您仍可先在下方准备备注。" },
  greeting: { en: "Opening message", zh: "开场白" },
  greetingHint: { en: "The first thing visitors read when they open the chat.", zh: "访客打开聊天后看到的第一句话。" },
  useSuggested: { en: "Use suggestion", zh: "使用建议" },
  bothEmpty: { en: "Both languages are empty, so the chat would open with no message.", zh: "两种语言都为空，聊天将以空白讯息开场。" },
  fromPage: { en: "From your page", zh: "来自您的页面" },
  basics: { en: "Name and WhatsApp", zh: "名称与 WhatsApp" },
  basicsName: { en: "Name", zh: "名称" },
  skipped: { en: "Not used for answers:", zh: "不用于回答：" },
  emptySections: { en: "empty", zh: "空白" },
  nothingYet: { en: "Your page has no text it can use yet.", zh: "您的页面暂时没有可用的文字。" },
  yourNotes: { en: "Your notes", zh: "您的备注" },
  notesHint: { en: "Facts that are not on your page. Only add what you are happy for customers to see.", zh: "页面上没有的信息。只添加您愿意让顾客看到的内容。" },
  notesCount: { en: "{n} of {max} notes", zh: "{n} / {max} 条备注" },
  notesFull: { en: "You have reached {max} notes. Remove one to add another.", zh: "已达到 {max} 条备注上限，请先移除一条再添加。" },
  addNote: { en: "Add a note", zh: "添加备注" },
  emptyNotes: { en: "No notes yet. Customers often ask about these. Tap one to start:", zh: "暂无备注。顾客常问这些问题，点按一个开始：" },
  emptyBody: { en: "No details yet: the assistant ignores this note.", zh: "尚未填写详情：助手会忽略这条备注。" },
  untitled: { en: "Untitled note", zh: "未命名备注" },
  starters: [
    { en: "Parking", zh: "停车" },
    { en: "Payment methods", zh: "付款方式" },
    { en: "Refund and cancellation policy", zh: "退款与取消政策" },
    { en: "What to bring", zh: "需要携带什么" },
  ],
  testOffFirst: { en: "Turn the assistant on in step 1 to test it.", zh: "请先在第 1 步开启助手，再进行测试。" },
  testHint: { en: "Ask what a customer would ask. It answers from your saved draft, so give new changes a moment to save. Tests are not shown in Chat questions.", zh: "像顾客一样提问。助手根据已保存的草稿回答，新改动请稍等保存。测试不会出现在“聊天提问”中。" },
  testLabel: { en: "Test question", zh: "测试问题" },
  testPlaceholder: { en: "e.g. Where can I park?", zh: "例如：附近哪里可以停车？" },
  send: { en: "Ask", zh: "提问" },
  sending: { en: "Thinking…", zh: "思考中…" },
  clear: { en: "Clear", zh: "清空" },
  log: { en: "Test conversation", zh: "测试对话" },
  you: { en: "You", zh: "您" },
  bot: { en: "Assistant", zh: "助手" },
  answered: { en: "Answered", zh: "已回答" },
  handedOff: { en: "Didn’t know: sent the visitor to WhatsApp or your form", zh: "不知道答案：引导访客使用 WhatsApp 或表单" },
  leadTest: { en: "Would pass this request to your Enquiries (not saved in a test)", zh: "会将此请求转到“咨询”（测试时不保存）" },
  addForQ: { en: "Add a note for this question", zh: "为这个问题添加备注" },
  noteAdded: { en: "Note added in step 2", zh: "已在第 2 步添加备注" },
  tested: { en: "Tested", zh: "已测试" },
  notTested: { en: "Not tried yet", zh: "尚未测试" },
  retry: { en: "Try again", zh: "重试" },
  openPreview: { en: "Or open the chat in the page preview", zh: "或在页面预览中打开聊天" },
  err401: { en: "You need to be signed in to test your draft. Sign in again, then try again.", zh: "需要登录才能测试草稿。请重新登录后再试。" },
  err429: { en: "Too many test messages for now, or today’s AI allowance is used up. Wait a while and try again.", zh: "测试讯息过多，或今日 AI 额度已用完。请稍后再试。" },
  err404: { en: "Your saved draft still has the assistant turned off. Wait for “Saved”, then try again.", zh: "已保存的草稿中助手仍未开启。请等待显示“已保存”后再试。" },
  err5xx: { en: "The assistant is unavailable right now. Try again in a moment.", zh: "助手暂时无法使用，请稍后再试。" },
  errNet: { en: "Could not reach the assistant. Check your connection and try again.", zh: "无法连接助手。请检查网络后重试。" },
  chars: { en: "characters", zh: "字" },
};
export const CB2 = {
  knowsStatus: { en: "{a} sections, {b} notes", zh: "{a} 个区块，{b} 条备注" },
  noDetails: { en: "No details", zh: "无详情" },
  greetingMissing: { en: "Missing", zh: "缺少" },
  itemsOf: { en: "{n} {x}", zh: "{x} {n} 项" },
};

/** Photo upload (ImageField). */
export const IMG = {
  upload: { en: "Upload photo", zh: "上传照片" },
  replace: { en: "Replace photo", zh: "更换照片" },
  drop: { en: "or drop a JPEG, PNG or WebP here", zh: "或将 JPEG、PNG、WebP 照片拖到这里" },
  dropNow: { en: "Drop the photo to upload it", zh: "松开即可上传照片" },
  preparing: { en: "Preparing photo…", zh: "正在处理照片…" },
  uploading: { en: "Uploading…", zh: "正在上传…" },
  done: { en: "Photo uploaded.", zh: "照片已上传。" },
  removed: { en: "Photo removed.", zh: "照片已移除。" },
  remove: { en: "Remove", zh: "移除" },
  removeLabel: { en: "Remove photo", zh: "移除照片" },
  pasteLink: { en: "or paste a link", zh: "或粘贴图片链接" },
  linkLabel: { en: "Image link (https://…)", zh: "图片链接（https://…）" },
  badLink: { en: "Enter an image link starting with https://.", zh: "请填写以 https:// 开头的图片链接。" },
  preview: { en: "Current photo", zh: "当前照片" },
  dismiss: { en: "Dismiss", zh: "关闭" },
  library: { en: "Choose from uploaded photos", zh: "从已上传的照片中选择" },
  libCount: { en: "{n} of {max} photos", zh: "{n} / {max} 张照片" },
  libFull: { en: "This site has reached the limit of {max} photos. Choose one below, or delete one you no longer use.", zh: "此网站的照片已达 {max} 张上限。请从下方选择一张，或删除不再使用的照片。" },
  libEmpty: { en: "No photos uploaded yet.", zh: "还没有上传过照片。" },
  libLoading: { en: "Loading photos…", zh: "正在加载照片…" },
  libFailed: { en: "Could not load your photos. Try again.", zh: "无法加载照片，请重试。" },
  libOff: { en: "Photo upload is not switched on for this site yet.", zh: "此网站尚未开启照片上传。" },
  retry: { en: "Try again", zh: "重试" },
  use: { en: "Use this photo", zh: "使用此照片" },
  current: { en: "In this field", zh: "当前使用" },
  inUse: { en: "In use", zh: "使用中" },
  inUseWhy: { en: "A section of this site, another of your sites, or a change you can still undo uses this photo. Remove it there first, then it can be deleted.", zh: "此网站的某个区块、您的其他网站或可撤销的更改仍在使用此照片。请先在那里移除，然后才能删除。" },
  del: { en: "Delete", zh: "删除" },
  delLabel: { en: "Delete this photo from storage", zh: "从存储中删除此照片" },
  delAsk: { en: "Delete for good?", zh: "确定永久删除？" },
  delYes: { en: "Delete", zh: "删除" },
  delNo: { en: "Keep", zh: "保留" },
  delDone: { en: "Photo deleted.", zh: "照片已删除。" },
  delFailed: { en: "Could not delete that photo. Try again.", zh: "无法删除该照片，请重试。" },
  delBusy: { en: "That photo is in use, so it was kept.", zh: "该照片正在使用，已保留。" },
  photoN: { en: "Photo {n}", zh: "照片 {n}" },
};

/** Why an upload failed (keys match UploadError in lib/images.ts). */
export const UPLOAD_ERR = {
  too_large: { en: "That photo is too large. Use one under 2 MB, or a smaller photo.", zh: "照片太大。请使用小于 2 MB 的照片。" },
  type: { en: "That file is not a photo we can use. Use a JPEG, PNG or WebP.", zh: "无法使用此文件。请使用 JPEG、PNG 或 WebP 照片。" },
  quota: { en: "This site already has 60 photos, the most it can keep. Choose one under “Choose from uploaded photos”, or delete one you no longer use.", zh: "此网站已有 60 张照片，已达上限。请在“从已上传的照片中选择”中选用一张，或删除不再使用的照片。" },
  auth: { en: "You are signed out. Sign in again to upload photos.", zh: "您已退出登录。请重新登录后再上传照片。" },
  storage_off: { en: "Photo upload is not switched on for this site yet. Paste a link instead.", zh: "此网站尚未开启照片上传。请改为粘贴图片链接。" },
  busy: { en: "Too many uploads at once. Wait a minute and try again.", zh: "上传过于频繁，请稍候一分钟再试。" },
  failed: { en: "Upload failed. Check your connection and try again.", zh: "上传失败，请检查网络后重试。" },
};

/** Sharing a live site: the share panel, its buttons and the printed counter sign. */
export const SHARE = {
  share: { en: "Share", zh: "分享" },
  title: { en: "Share your site", zh: "分享您的网站" },
  intro: { en: "Send the link to customers or put the QR code on your counter.", zh: "把链接发给顾客，或把二维码放在柜台上。" },
  address: { en: "Your site address", zh: "您的网站地址" },
  copy: { en: "Copy", zh: "复制" },
  copied: { en: "Copied", zh: "已复制" },
  copiedSay: { en: "Link copied", zh: "链接已复制" },
  copyFailed: { en: "Could not copy. Select the address and copy it.", zh: "无法复制，请选中网址后手动复制。" },
  whatsapp: { en: "Share on WhatsApp", zh: "通过 WhatsApp 分享" },
  more: { en: "Share…", zh: "分享…" },
  qr: { en: "QR code for", zh: "二维码：" },
  download: { en: "Download QR (PNG)", zh: "下载二维码（PNG）" },
  print: { en: "Print a counter sign", zh: "打印柜台告示" },
  scan: { en: "Scan to visit our site", zh: "扫码访问我们的网站" },
  close: { en: "Close", zh: "关闭" },
  failed: { en: "Could not make the QR code for this address.", zh: "无法为此网址生成二维码。" },
};

/**
 * Keyboard shortcuts: the ONE list the help dialog is built from. Keep it in step with
 * useHistory.ts / docOps.ts (undo, redo), useSectionOps.ts (Alt+Arrow, Delete), InlineText.tsx (Enter, Escape).
 * Key tokens: "Mod" (⌘ on macOS, Ctrl elsewhere), "Alt" (⌥ on macOS), "Shift", or a literal key.
 * Each entry has one or more alternative combinations.
 */
export type KeyCombo = string[];
export const SHORTCUTS: { id: string; keys: KeyCombo[]; label: { en: string; zh: string } }[] = [
  { id: "undo", keys: [["Mod", "Z"]], label: { en: "Undo", zh: "撤销" } },
  { id: "redo", keys: [["Mod", "Shift", "Z"], ["Ctrl", "Y"]], label: { en: "Redo", zh: "重做" } },
  { id: "up", keys: [["Alt", "↑"]], label: { en: "Move the selected section up", zh: "上移所选区块" } },
  { id: "down", keys: [["Alt", "↓"]], label: { en: "Move the selected section down", zh: "下移所选区块" } },
  { id: "remove", keys: [["Delete"], ["Backspace"]], label: { en: "Remove the selected section (its handle in focus)", zh: "移除所选区块（焦点在其手柄上时）" } },
  { id: "edit", keys: [["Enter"]], label: { en: "Edit the text of the selected section", zh: "编辑所选区块的文字" } },
  { id: "commit", keys: [["Enter"]], label: { en: "Finish editing text", zh: "完成文字编辑" } },
  { id: "cancel", keys: [["Esc"]], label: { en: "Cancel editing, or close a window", zh: "取消编辑，或关闭窗口" } },
  { id: "drag", keys: [["Space"]], label: { en: "Pick up or drop a section with its handle, then use ↑ ↓", zh: "用手柄拿起或放下区块，再按 ↑ ↓ 移动" } },
  { id: "help", keys: [["?"]], label: { en: "Open this help", zh: "打开此帮助" } },
];

export const HELP = {
  open: { en: "Help and shortcuts", zh: "帮助和快捷键" },
  close: { en: "Close", zh: "关闭" },
  how: { en: "How do I…", zh: "我该如何…" },
  keys: { en: "Keyboard shortcuts", zh: "键盘快捷键" },
  tipsAgain: { en: "Show tips again", zh: "再次显示提示" },
  tipsReset: { en: "Tips will show again", zh: "提示将再次显示" },
  tasks: [
    { id: "text", q: { en: "Change text", zh: "修改文字" }, a: { en: "Double-click any text on the page, type, then press Enter.", zh: "双击页面上的任何文字，输入后按 Enter。" } },
    { id: "add", q: { en: "Add a section", zh: "添加区块" }, a: { en: "Click the “+” between two sections, or drag one in from Sections.", zh: "点击两个区块之间的“+”，或从“区块”中拖入。" } },
    { id: "move", q: { en: "Reorder sections", zh: "调整区块顺序" }, a: { en: "Drag a section by its handle, or select it and press Alt+↑ or Alt+↓.", zh: "拖动区块的手柄，或选中后按 Alt+↑ 或 Alt+↓。" } },
    { id: "phone", q: { en: "See it on a phone", zh: "查看手机效果" }, a: { en: "Use the Desktop / Phone switch above the page.", zh: "使用页面上方的“电脑 / 手机”切换。" } },
    { id: "ai", q: { en: "Build with AI", zh: "用 AI 建站" }, a: { en: "Open the AI builder tab and describe what you want.", zh: "打开“AI 建站”标签，描述您想要的内容。" } },
    { id: "chat", q: { en: "Set up the chat assistant", zh: "设置聊天助手" }, a: { en: "Open the Chat assistant tab, add notes, then turn it on.", zh: "打开“聊天助手”标签，添加备注后开启。" } },
    { id: "publish", q: { en: "Publish my site", zh: "发布网站" }, a: { en: "Press Publish. We check the site first, then it goes live.", zh: "点击“发布”。我们会先检查网站，然后上线。" } },
    { id: "share", q: { en: "Share it with a QR code", zh: "用二维码分享" }, a: { en: "After publishing, press Share for the link and a printable QR code.", zh: "发布后点击“分享”，获取链接和可打印的二维码。" } },
  ],
};

export const TIPS = {
  next: { en: "Next", zh: "下一步" },
  done: { en: "Got it", zh: "知道了" },
  skip: { en: "Skip all", zh: "全部跳过" },
  of: { en: "{n} of {t}", zh: "第 {n} 条，共 {t} 条" },
  region: { en: "Editor tips", zh: "编辑器提示" },
  text: { en: "Double-click any text to edit it.", zh: "双击任何文字即可编辑。" },
  add: { en: "Add a section here.", zh: "在此处添加区块。" },
  publish: { en: "Publish when you are ready. We check the site first.", zh: "准备好后点击发布，我们会先检查网站。" },
};
