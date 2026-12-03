import { Lang } from "./types";

/** Fixed wording on published sites (form labels, buttons, notices). */
const T = {
  name: { en: "Your name", zh: "您的姓名" },
  contact: { en: "Phone or email", zh: "电话或电邮" },
  message: { en: "How can we help?", zh: "我们能帮您什么？" },
  send: { en: "Send message", zh: "发送留言" },
  sending: { en: "Sending…", zh: "发送中…" },
  sent: { en: "Thank you. Your message has been sent.", zh: "谢谢，您的留言已发送。" },
  failed: { en: "Could not send. Please try again.", zh: "发送失败，请再试一次。" },
  consent: {
    en: "We use these details only to reply to you.",
    zh: "我们仅使用这些资料回复您。",
  },
  map: { en: "Open in Google Maps", zh: "在谷歌地图中打开" },
  whatsapp: { en: "Chat on WhatsApp", zh: "WhatsApp 联系" },
  demo: {
    en: "Demo site. This business and its content are samples.",
    zh: "示范网站。此商家及其内容均为示例。",
  },
  rights: { en: "All rights reserved.", zh: "版权所有。" },
  photo: { en: "Photo", zh: "照片" },
  chatOpen: { en: "Ask us", zh: "问问我们" },
  chatTitle: { en: "Ask us anything", zh: "有问必答" },
  chatClose: { en: "Close chat", zh: "关闭聊天" },
  chatPlaceholder: { en: "Type your question…", zh: "输入您的问题…" },
  chatSend: { en: "Send", zh: "发送" },
  chatThinking: { en: "Typing…", zh: "正在输入…" },
  chatNote: { en: "AI assistant. Answers come from this website and may be incomplete.", zh: "AI 助手。回答来自本网站内容，可能不完整。" },
  chatForm: { en: "Leave a message", zh: "留言" },
  chatError: { en: "Something went wrong. Please try again.", zh: "出了点问题，请再试一次。" },
  chatDraft: { en: "Test mode: answering from your unpublished draft.", zh: "测试模式：根据未发布的草稿回答。" },
  onGoogle: { en: "on Google", zh: "谷歌评分" },
  reviewsWord: { en: "reviews", zh: "条评价" },
  qrAlt: { en: "PayNow QR code", zh: "PayNow 收款码" },
  scanPay: { en: "Scan with your banking app", zh: "使用银行应用扫码" },
  hours: { en: "Hours", zh: "营业时间" },
  directions: { en: "Get directions", zh: "查看路线" },
  mapOf: { en: "Map of", zh: "地图：" },
  usual: { en: "Usual price", zh: "原价" },
  email: { en: "Email", zh: "电邮" },
  phone: { en: "Phone", zh: "电话" },
} as const;

export const st = (key: keyof typeof T, lang: Lang) => T[key][lang];
