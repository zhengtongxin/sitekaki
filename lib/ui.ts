import { Lang } from "./types";

/** Wording for the platform itself (dashboard and builder), in both languages. */
const UI = {
  product: { en: "SiteKaki", zh: "SiteKaki" },
  tagline: { en: "Build your business website by dragging in the parts you need.", zh: "拖入所需的组件，即可搭建您的商业网站。" },
  yourSites: { en: "Your sites", zh: "您的网站" },
  newSite: { en: "Create a site", zh: "创建网站" },
  bizName: { en: "Business name", zh: "商家名称" },
  address: { en: "Web address", zh: "网址" },
  addressHint: { en: "Lowercase letters, numbers and dashes, 3 to 32 characters.", zh: "小写字母、数字和连字符，3 至 32 个字符。" },
  startWith: { en: "Start with", zh: "起始内容" },
  starter: { en: "Starter layout", zh: "基础布局" },
  blank: { en: "Empty page", zh: "空白页面" },
  create: { en: "Create and open builder", zh: "创建并打开编辑器" },
  creating: { en: "Creating…", zh: "创建中…" },
  errSlug: { en: "That web address is not valid.", zh: "该网址无效。" },
  errTaken: { en: "That web address is already taken.", zh: "该网址已被使用。" },
  errName: { en: "Enter a business name.", zh: "请输入商家名称。" },
  errGeneric: { en: "Something went wrong. Try again.", zh: "出了点问题，请再试一次。" },
  edit: { en: "Edit", zh: "编辑" },
  viewLive: { en: "View live site", zh: "查看已发布网站" },
  enquiries: { en: "Enquiries", zh: "咨询" },
  live: { en: "Live", zh: "已发布" },
  draft: { en: "Draft", zh: "草稿" },
  changes: { en: "Unpublished changes", zh: "有未发布的修改" },
  sections: { en: "sections", zh: "个组件" },
  delete: { en: "Delete", zh: "删除" },
  confirmDelete: { en: "Delete this site and its enquiries? This cannot be undone.", zh: "删除此网站及其咨询记录？此操作无法撤销。" },
  back: { en: "All sites", zh: "所有网站" },
  components: { en: "Components", zh: "组件" },
  paletteHint: { en: "Drag onto the page, or click to add at the end.", zh: "拖到页面上，或点击添加到末尾。" },
  comingSoon: { en: "Coming later", zh: "即将推出" },
  phase: { en: "Phase", zh: "阶段" },
  emptyCanvas: { en: "Drag a component here to start your page.", zh: "将组件拖到此处，开始搭建页面。" },
  siteSettings: { en: "Site settings", zh: "网站设置" },
  siteSettingsHint: { en: "Select a section on the page to edit its content.", zh: "点击页面上的组件以编辑内容。" },
  brandColour: { en: "Brand colour", zh: "品牌颜色" },
  darkMode: { en: "Dark background", zh: "深色背景" },
  whatsapp: { en: "WhatsApp number", zh: "WhatsApp 号码" },
  whatsappHint: { en: "With country code, digits only, e.g. 6581234567. Leave empty to hide the button.", zh: "含国家代码，仅数字，例如 6581234567。留空则隐藏按钮。" },
  demoBanner: { en: "Show “demo site” banner", zh: "显示“示范网站”横幅" },
  english: { en: "English", zh: "英文" },
  chinese: { en: "中文", zh: "中文" },
  preview: { en: "Preview", zh: "预览" },
  desktop: { en: "Desktop", zh: "电脑" },
  phone: { en: "Phone", zh: "手机" },
  saving: { en: "Saving…", zh: "保存中…" },
  saved: { en: "Saved", zh: "已保存" },
  saveFailed: { en: "Not saved. Retrying on next change.", zh: "未保存，下次修改时重试。" },
  publish: { en: "Publish", zh: "发布" },
  publishChanges: { en: "Publish changes", zh: "发布修改" },
  published: { en: "Published", zh: "已发布" },
  unpublish: { en: "Take offline", zh: "下线" },
  moveUp: { en: "Move up", zh: "上移" },
  moveDown: { en: "Move down", zh: "下移" },
  duplicate: { en: "Duplicate", zh: "复制" },
  remove: { en: "Remove", zh: "移除" },
  add: { en: "Add", zh: "添加" },
  done: { en: "Back to site settings", zh: "返回网站设置" },
  noEnquiries: { en: "No enquiries yet. Messages from your site's enquiry form appear here.", zh: "暂无咨询。顾客通过网站表单提交的留言会显示在这里。" },
  when: { en: "Received", zh: "收到时间" },
  from: { en: "From", zh: "来自" },
  contact: { en: "Contact", zh: "联系方式" },
  message: { en: "Message", zh: "留言" },
  notLive: { en: "This site is not published yet.", zh: "此网站尚未发布。" },
  dragHandle: { en: "Drag to reorder", zh: "拖动以调整顺序" },
  assistant: { en: "AI chat assistant", zh: "AI 聊天助手" },
  assistantBlurb: { en: "Answers customers from your site's content", zh: "根据您网站的内容回答顾客" },
  assistantOn: { en: "Turn on the assistant", zh: "启用助手" },
  assistantHint: { en: "It answers only from what is on your page plus the notes below, in English and 中文. When it doesn't know, it points customers to WhatsApp or your enquiry form.", zh: "它只根据页面内容和下方的备注回答，支持英文和中文。不知道答案时，会引导顾客使用 WhatsApp 或咨询表单。" },
  whatsappMsg: { en: "Message already typed for the customer (optional)", zh: "为顾客预先填好的讯息（可选）" },
  greeting: { en: "Opening message", zh: "开场白" },
  notes: { en: "Extra things it should know", zh: "它还应该知道的事" },
  notesHint: { en: "For example parking, refund rules or what to bring. Only add information you are happy for customers to see.", zh: "例如停车、退款规定或需携带的物品。只添加您愿意让顾客看到的信息。" },
  note: { en: "note", zh: "备注" },
  noteTitle: { en: "Topic", zh: "主题" },
  noteBody: { en: "Details", zh: "详情" },
  tryIt: { en: "Try it: use the “Ask us” button at the bottom of the preview. It answers from this draft.", zh: "试用：点击预览底部的“问问我们”按钮。它会根据此草稿回答。" },
  chats: { en: "Chat questions", zh: "聊天提问" },
  chatsIntro: { en: "What visitors asked your assistant. Questions it could not answer are gaps in your site: add the answer to your page or to the assistant's notes.", zh: "访客向助手提出的问题。未能回答的问题说明网站信息有缺口：请把答案加到页面或助手的备注中。" },
  noChats: { en: "No questions yet.", zh: "暂无提问。" },
  question: { en: "Question", zh: "问题" },
  answerCol: { en: "Assistant's reply", zh: "助手的回复" },
  unanswered: { en: "Could not answer", zh: "未能回答" },
  answeredOk: { en: "Answered", zh: "已回答" },
  onlyGaps: { en: "Unanswered only", zh: "只看未回答" },
  showAll: { en: "All questions", zh: "全部问题" },
  demoTpl: { en: "Fight studio demo (sample content)", zh: "搏击馆示范（示例内容）" },
  errLimit: { en: "You have reached the limit of 10 sites.", zh: "您已达到 10 个网站的上限。" },
  noSites: { en: "No sites yet. Create your first one.", zh: "还没有网站。创建您的第一个网站吧。" },
  signIn: { en: "Sign in", zh: "登录" },
  signUp: { en: "Create account", zh: "注册帐号" },
  signOut: { en: "Sign out", zh: "退出" },
  email: { en: "Email", zh: "电邮" },
  password: { en: "Password", zh: "密码" },
  passwordHint: { en: "At least 8 characters.", zh: "至少 8 个字符。" },
  haveAccount: { en: "Already have an account? Sign in", zh: "已有帐号？登录" },
  needAccount: { en: "New here? Create an account", zh: "第一次使用？注册帐号" },
  checkEmail: { en: "Check your email and open the confirmation link, then sign in here.", zh: "请查看电邮并打开确认链接，然后在此登录。" },
  errLogin: { en: "Email or password is incorrect, or the email is not confirmed yet.", zh: "电邮或密码不正确，或电邮尚未确认。" },
  errSignup: { en: "Could not create the account. Check the email address and try again.", zh: "无法创建帐号。请检查电邮地址后重试。" },
  errLink: { en: "That confirmation link is no longer valid. Sign in or sign up again.", zh: "该确认链接已失效。请重新登录或注册。" },
  working: { en: "Please wait…", zh: "请稍候…" },
  seeDemo: { en: "See a demo site", zh: "查看示范网站" },
  pitch1: { en: "Pick the parts your business needs", zh: "选择您的业务所需的组件" },
  pitch2: { en: "Drag them into place and edit in English and 中文", zh: "拖放到位，并以英文和中文编辑" },
  pitch3: { en: "Publish to your own web address", zh: "发布到您自己的网址" },
} as const;

export type UiKey = keyof typeof UI;
export const ui = (key: UiKey, lang: Lang): string => UI[key][lang];
export const UI_COOKIE = "ui_lang";
export const parseLang = (v: unknown): Lang => (v === "zh" ? "zh" : "en");

/**
 * Address of a published site. With a wildcard domain attached (or on
 * localhost) each site gets its own subdomain; otherwise it lives at /s/<slug>.
 */
export function liveUrl(slug: string, host: string, lang?: Lang): string {
  const q = lang === "zh" ? "?lang=zh" : "";
  const local = host.startsWith("localhost") || host.startsWith("127.");
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN || (local ? host : "");
  if (!root) return `/s/${slug}${q}`;
  return `${local ? "http" : "https"}://${slug}.${root}/${q}`;
}

/** The same address without the protocol, for display. */
export const liveLabel = (slug: string, host: string) => {
  const url = liveUrl(slug, host);
  return url.startsWith("/") ? host + url : url.replace(/^https?:\/\//, "").replace(/\/$/, "");
};
