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
  email: { en: "Email", zh: "电邮" },
  phone: { en: "Phone", zh: "电话" },
} as const;

export const st = (key: keyof typeof T, lang: Lang) => T[key][lang];
