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
      {
        key: "rating",
        label: l("Google rating (optional)", "谷歌评分（可选）"),
        kind: "plain",
        hint: l("For example 4.8. Use your real rating; leave empty to hide.", "例如 4.8。请填写真实评分；留空则不显示。"),
      },
      { key: "ratingCount", label: l("Number of Google reviews (optional)", "谷歌评价数量（可选）"), kind: "plain" },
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
  {
    type: "announce",
    label: l("Announcement bar", "公告栏"),
    blurb: l("One line for a promo, notice or cut-off time", "一行促销、通知或截单时间"),
    icon: "▬",
    fields: [
      { key: "text", label: l("Announcement", "公告内容"), kind: "text" },
      { key: "linkText", label: l("Link text (optional)", "链接文字（可选）"), kind: "text" },
      {
        key: "linkUrl",
        label: l("Link address (optional)", "链接地址（可选）"),
        kind: "plain",
        hint: l("Leave empty to point to your enquiry form or WhatsApp.", "留空则指向咨询表单或 WhatsApp。"),
      },
    ],
    create: () => ({
      text: l("Free delivery for orders above S$60 this month.", "本月订单满 S$60 免运费。"),
      linkText: l("", ""),
      linkUrl: "",
    }),
  },
  {
    type: "offer",
    label: l("First-visit offer", "首次体验优惠"),
    blurb: l("A trial or first-time deal with one clear button", "体验课或新客优惠，配一个明确的按钮"),
    icon: "✦",
    fields: [
      { key: "badge", label: l("Small label", "小标签"), kind: "text" },
      { key: "title", label: l("Offer headline", "优惠标题"), kind: "text" },
      { key: "body", label: l("What is included", "包含内容"), kind: "long" },
      { key: "price", label: l("Offer price", "优惠价"), kind: "plain" },
      { key: "was", label: l("Usual price (optional)", "原价（可选）"), kind: "plain" },
      { key: "cta", label: l("Button text", "按钮文字"), kind: "text" },
      { key: "terms", label: l("Conditions (optional)", "条件（可选）"), kind: "text" },
    ],
    create: () => ({
      badge: l("First visit", "首次光临"),
      title: l("Try us for less", "优惠体验"),
      body: l("Say what a new customer gets and how long it lasts.", "说明新顾客能得到什么，以及有效期多长。"),
      price: "S$20",
      was: "S$40",
      cta: l("Claim this offer", "领取优惠"),
      terms: l("New customers only. One per person.", "仅限新顾客，每人一次。"),
    }),
  },
  {
    type: "trust",
    label: l("Trust strip", "信誉标志"),
    blurb: l("Licences, awards, press mentions and client logos", "执照、奖项、媒体报道和客户标志"),
    icon: "✓",
    fields: [
      { key: "title", label: l("Heading (optional)", "标题（可选）"), kind: "text" },
      {
        key: "items",
        label: l("Badges", "标志"),
        kind: "list",
        itemLabel: l("Badge", "标志"),
        fields: [
          { key: "name", label: l("Name", "名称"), kind: "text" },
          { key: "detail", label: l("Small line (optional)", "补充说明（可选）"), kind: "text" },
          { key: "logo", label: l("Logo image link (optional)", "标志图片链接（可选）"), kind: "plain" },
        ],
        newItem: () => ({ name: l("Licence or award", "执照或奖项"), detail: l("", ""), logo: "" }),
      },
    ],
    create: () => ({
      title: l("Why customers trust us", "顾客信赖我们的原因"),
      items: [
        { id: newId(), name: l("Your licence or registration", "您的执照或注册"), detail: l("Number or year", "编号或年份"), logo: "" },
        { id: newId(), name: l("An award you won", "您获得的奖项"), detail: l("Year", "年份"), logo: "" },
        { id: newId(), name: l("Where you were featured", "报道过您的媒体"), detail: l("", ""), logo: "" },
      ],
    }),
  },
  {
    type: "faq",
    label: l("Questions and answers", "常见问题"),
    blurb: l("Fold-out answers; the AI assistant uses them too", "可展开的问答；AI 助手也会参考"),
    icon: "?",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      {
        key: "items",
        label: l("Questions", "问题"),
        kind: "list",
        itemLabel: l("Question", "问题"),
        fields: [
          { key: "q", label: l("Question", "问题"), kind: "text" },
          { key: "a", label: l("Answer", "回答"), kind: "long" },
        ],
        newItem: () => ({ q: l("New question", "新问题"), a: l("", "") }),
      },
    ],
    create: () => ({
      title: l("Common questions", "常见问题"),
      items: [
        { id: newId(), q: l("Do I need to book ahead?", "需要提前预约吗？"), a: l("Write your answer here.", "在此填写回答。") },
        { id: newId(), q: l("How can I pay?", "可以怎样付款？"), a: l("Write your answer here.", "在此填写回答。") },
        { id: newId(), q: l("Can I cancel or reschedule?", "可以取消或改期吗？"), a: l("Write your answer here.", "在此填写回答。") },
      ],
    }),
  },
  {
    type: "locations",
    label: l("Outlets and map", "分店与地图"),
    blurb: l("Each outlet with address, nearest MRT, contact and a map", "每间分店的地址、最近地铁站、联系方式和地图"),
    icon: "⚑",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      { key: "showMap", label: l("Show a map for each outlet", "为每间分店显示地图"), kind: "toggle" },
      {
        key: "items",
        label: l("Outlets", "分店"),
        kind: "list",
        itemLabel: l("Outlet", "分店"),
        fields: [
          { key: "name", label: l("Outlet name", "分店名称"), kind: "text" },
          { key: "address", label: l("Address", "地址"), kind: "long" },
          { key: "mrt", label: l("Nearest MRT (optional)", "最近地铁站（可选）"), kind: "text" },
          { key: "hours", label: l("Opening hours (optional)", "营业时间（可选）"), kind: "text" },
          { key: "phone", label: l("Phone (optional)", "电话（可选）"), kind: "plain" },
          { key: "whatsapp", label: l("WhatsApp number (optional)", "WhatsApp 号码（可选）"), kind: "plain", hint: l("With country code, for example 6591234567.", "含国家代码，例如 6591234567。") },
        ],
        newItem: () => ({ name: l("New outlet", "新分店"), address: l("", ""), mrt: l("", ""), hours: l("", ""), phone: "", whatsapp: "" }),
      },
    ],
    create: () => ({
      title: l("Where to find us", "我们的位置"),
      showMap: true,
      items: [
        {
          id: newId(),
          name: l("Main outlet", "总店"),
          address: l("Your street address, Singapore 000000", "您的地址，新加坡 000000"),
          mrt: l("5 minutes from your nearest MRT", "距最近地铁站 5 分钟"),
          hours: l("Daily, 10am – 8pm", "每天上午 10 点至晚上 8 点"),
          phone: "",
          whatsapp: "",
        },
      ],
    }),
  },
];

export const BLOCK_MAP = Object.fromEntries(BLOCKS.map((b) => [b.type, b])) as Record<BlockType, BlockDef>;

/** Components that arrive in later phases; shown in the palette as "coming soon". */
export const COMING_SOON: { label: L; phase: number; icon: string }[] = [
  { label: l("Booking and timetable", "预约与时间表"), phase: 3, icon: "◷" },
  { label: l("Payments and packages", "付款与配套"), phase: 3, icon: "$" },
  { label: l("Product shop", "商品店铺"), phase: 3, icon: "▣" },
];

export const createBlock = (type: BlockType): Block => ({
  id: newId(),
  type,
  data: BLOCK_MAP[type].create(),
});
