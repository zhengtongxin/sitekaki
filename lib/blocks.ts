import { Block, BlockType, L, newId } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * text  = short text, one value per language
 * long  = paragraph text, one value per language
 * plain = one value shared by both languages (names, prices, links)
 */
export type FieldKind = "text" | "long" | "plain" | "toggle" | "rating" | "list";

export interface Field {
  key: string;
  label: L;
  kind: FieldKind;
  hint?: L;
  itemLabel?: L;
  fields?: Field[];
  newItem?: () => Record<string, any>;
}

export interface BlockDef {
  type: BlockType;
  label: L;
  blurb: L;
  icon: string;
  fields: Field[];
  create: () => Record<string, any>;
}

const l = (en: string, zh: string): L => ({ en, zh });

export const BLOCKS: BlockDef[] = [
  {
    type: "hero",
    label: l("Welcome banner", "首页横幅"),
    blurb: l("Headline, short pitch and a button", "标题、简介和按钮"),
    icon: "◧",
    fields: [
      { key: "eyebrow", label: l("Small line above headline", "标题上方小字"), kind: "text" },
      { key: "title", label: l("Headline", "主标题"), kind: "text" },
      { key: "subtitle", label: l("Short pitch", "简介"), kind: "long" },
      { key: "cta", label: l("Button text", "按钮文字"), kind: "text" },
      {
        key: "image",
        label: l("Background image link (optional)", "背景图片链接（可选）"),
        kind: "plain",
      },
    ],
    create: () => ({
      eyebrow: l("Your neighbourhood · Singapore", "您的社区 · 新加坡"),
      title: l("Say what you do in one line", "用一句话介绍您的业务"),
      subtitle: l(
        "Add a sentence or two about who you help and why customers choose you.",
        "用一两句话说明您服务的对象，以及顾客选择您的原因。"
      ),
      cta: l("Get in touch", "联系我们"),
      image: "",
    }),
  },
  {
    type: "about",
    label: l("About us", "关于我们"),
    blurb: l("Your story in a few sentences", "用几句话讲述您的故事"),
    icon: "¶",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      { key: "body", label: l("Text", "正文"), kind: "long" },
    ],
    create: () => ({
      title: l("About us", "关于我们"),
      body: l(
        "Tell customers how the business started, what you care about and what makes you different.",
        "告诉顾客您的创业故事、您重视什么，以及您的独特之处。"
      ),
    }),
  },
  {
    type: "services",
    label: l("Services and prices", "服务与价格"),
    blurb: l("What you offer, with optional prices", "您提供的服务，可附价格"),
    icon: "▤",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      { key: "intro", label: l("Intro line", "简介"), kind: "text" },
      {
        key: "items",
        label: l("Services", "服务项目"),
        kind: "list",
        itemLabel: l("Service", "服务"),
        fields: [
          { key: "name", label: l("Name", "名称"), kind: "text" },
          { key: "desc", label: l("Description", "说明"), kind: "long" },
          { key: "price", label: l("Price (optional)", "价格（可选）"), kind: "plain" },
        ],
        newItem: () => ({
          name: l("New service", "新服务"),
          desc: l("Describe it in a sentence.", "用一句话说明。"),
          price: "",
        }),
      },
    ],
    create: () => ({
      title: l("What we offer", "我们的服务"),
      intro: l("", ""),
      items: [
        { id: newId(), name: l("Service one", "服务一"), desc: l("Describe it in a sentence.", "用一句话说明。"), price: "S$50" },
        { id: newId(), name: l("Service two", "服务二"), desc: l("Describe it in a sentence.", "用一句话说明。"), price: "S$80" },
        { id: newId(), name: l("Service three", "服务三"), desc: l("Describe it in a sentence.", "用一句话说明。"), price: "" },
      ],
    }),
  },
  {
    type: "team",
    label: l("Team", "团队"),
    blurb: l("The people customers will meet", "顾客将见到的团队成员"),
    icon: "☺",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      {
        key: "items",
        label: l("People", "成员"),
        kind: "list",
        itemLabel: l("Person", "成员"),
        fields: [
          { key: "name", label: l("Name", "姓名"), kind: "plain" },
          { key: "role", label: l("Role", "职位"), kind: "text" },
          { key: "bio", label: l("Short bio", "简介"), kind: "long" },
          { key: "photo", label: l("Photo link (optional)", "照片链接（可选）"), kind: "plain" },
        ],
        newItem: () => ({ name: "Name", role: l("Role", "职位"), bio: l("", ""), photo: "" }),
      },
    ],
    create: () => ({
      title: l("Meet the team", "认识我们的团队"),
      items: [
        { id: newId(), name: "Name", role: l("Founder", "创办人"), bio: l("A line about this person.", "介绍这位成员。"), photo: "" },
        { id: newId(), name: "Name", role: l("Team member", "团队成员"), bio: l("A line about this person.", "介绍这位成员。"), photo: "" },
      ],
    }),
  },
  {
    type: "reviews",
    label: l("Reviews", "顾客评价"),
    blurb: l("What customers say about you", "顾客对您的评价"),
    icon: "★",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      {
        key: "items",
        label: l("Reviews", "评价"),
        kind: "list",
        itemLabel: l("Review", "评价"),
        fields: [
          { key: "quote", label: l("What they said", "评价内容"), kind: "long" },
          { key: "author", label: l("Customer name", "顾客姓名"), kind: "plain" },
          { key: "rating", label: l("Stars", "星级"), kind: "rating" },
        ],
        newItem: () => ({ quote: l("", ""), author: "", rating: 5 }),
      },
    ],
    create: () => ({
      title: l("What customers say", "顾客怎么说"),
      items: [
        { id: newId(), quote: l("Paste a real customer review here.", "在此粘贴真实的顾客评价。"), author: "Customer name", rating: 5 },
        { id: newId(), quote: l("Paste a real customer review here.", "在此粘贴真实的顾客评价。"), author: "Customer name", rating: 5 },
      ],
    }),
  },
  {
    type: "gallery",
    label: l("Photo gallery", "照片集"),
    blurb: l("Show your space, work or products", "展示您的场地、作品或产品"),
    icon: "▦",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      {
        key: "items",
        label: l("Photos", "照片"),
        kind: "list",
        itemLabel: l("Photo", "照片"),
        fields: [
          { key: "url", label: l("Image link", "图片链接"), kind: "plain" },
          { key: "caption", label: l("Caption", "说明文字"), kind: "text" },
        ],
        newItem: () => ({ url: "", caption: l("", "") }),
      },
    ],
    create: () => ({
      title: l("Gallery", "照片集"),
      items: [
        { id: newId(), url: "", caption: l("Photo one", "照片一") },
        { id: newId(), url: "", caption: l("Photo two", "照片二") },
        { id: newId(), url: "", caption: l("Photo three", "照片三") },
      ],
    }),
  },
  {
    type: "hours",
    label: l("Location and hours", "地址与营业时间"),
    blurb: l("Where to find you and when you are open", "您的位置和营业时间"),
    icon: "⌖",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      { key: "address", label: l("Address", "地址"), kind: "long" },
      {
        key: "mapUrl",
        label: l("Google Maps link", "谷歌地图链接"),
        kind: "plain",
        hint: l("Leave empty to search for the address automatically.", "留空则自动按地址搜索。"),
      },
      {
        key: "rows",
        label: l("Opening hours", "营业时间"),
        kind: "list",
        itemLabel: l("Row", "行"),
        fields: [
          { key: "days", label: l("Days", "日期"), kind: "text" },
          { key: "time", label: l("Hours", "时间"), kind: "plain" },
        ],
        newItem: () => ({ days: l("Day", "日期"), time: "9am – 6pm" }),
      },
    ],
    create: () => ({
      title: l("Visit us", "到访我们"),
      address: l("Your street address, Singapore 000000", "您的地址，新加坡 000000"),
      mapUrl: "",
      rows: [
        { id: newId(), days: l("Monday – Friday", "星期一至星期五"), time: "9am – 6pm" },
        { id: newId(), days: l("Saturday", "星期六"), time: "10am – 4pm" },
        { id: newId(), days: l("Sunday", "星期日"), time: "Closed / 休息" },
      ],
    }),
  },
  {
    type: "contact",
    label: l("Enquiry form", "咨询表单"),
    blurb: l("Customers leave a message; you see it in Enquiries", "顾客留言后，您可在“咨询”中查看"),
    icon: "✉",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      { key: "intro", label: l("Intro line", "简介"), kind: "long" },
      { key: "email", label: l("Email shown to customers (optional)", "显示给顾客的电邮（可选）"), kind: "plain" },
      { key: "phone", label: l("Phone shown to customers (optional)", "显示给顾客的电话（可选）"), kind: "plain" },
    ],
    create: () => ({
      title: l("Get in touch", "联系我们"),
      intro: l("Leave a message and we will reply within one working day.", "请留言，我们会在一个工作日内回复。"),
      email: "",
      phone: "",
    }),
  },
  {
    type: "legal",
    label: l("Terms and privacy", "条款与隐私"),
    blurb: l("Fold-out notices at the bottom of the page", "页面底部可展开的声明"),
    icon: "§",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      {
        key: "items",
        label: l("Notices", "声明"),
        kind: "list",
        itemLabel: l("Notice", "声明"),
        fields: [
          { key: "name", label: l("Title", "标题"), kind: "text" },
          { key: "body", label: l("Text", "正文"), kind: "long" },
        ],
        newItem: () => ({ name: l("Notice", "声明"), body: l("", "") }),
      },
    ],
    create: () => ({
      title: l("The fine print", "条款细则"),
      items: [
        {
          id: newId(),
          name: l("Privacy notice", "隐私声明"),
          body: l(
            "We collect your name and contact details only to reply to your enquiry. We do not sell or share them. To see or delete your data, contact us. (Replace this with your own notice under Singapore's PDPA.)",
            "我们仅为回复您的咨询而收集您的姓名和联系方式，不会出售或分享。如需查看或删除您的资料，请联系我们。（请替换为符合新加坡《个人资料保护法》的声明。）"
          ),
        },
        {
          id: newId(),
          name: l("Terms of service", "服务条款"),
          body: l("Add your booking, payment and cancellation terms here.", "在此添加您的预约、付款和取消条款。"),
        },
      ],
    }),
  },
];

export const BLOCK_MAP = Object.fromEntries(BLOCKS.map((b) => [b.type, b])) as Record<BlockType, BlockDef>;

/** Components that arrive in later phases; shown in the palette as "coming soon". */
export const COMING_SOON: { label: L; phase: number; icon: string }[] = [
  { label: l("AI chat assistant", "AI 聊天助手"), phase: 2, icon: "✦" },
  { label: l("Booking and timetable", "预约与时间表"), phase: 3, icon: "◷" },
  { label: l("Payments and packages", "付款与配套"), phase: 3, icon: "$" },
  { label: l("Product shop", "商品店铺"), phase: 3, icon: "▣" },
];

export const createBlock = (type: BlockType): Block => ({
  id: newId(),
  type,
  data: BLOCK_MAP[type].create(),
});
