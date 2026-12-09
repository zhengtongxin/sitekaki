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
  /** Plain fields holding a web address: shows image/link feedback in the editor. */
  format?: "image" | "link";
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
    icon: "hero",
    fields: [
      { key: "eyebrow", label: l("Small line above headline", "标题上方小字"), kind: "text" },
      { key: "title", label: l("Headline", "主标题"), kind: "text" },
      { key: "subtitle", label: l("Short pitch", "简介"), kind: "long" },
      { key: "cta", label: l("Button text", "按钮文字"), kind: "text" },
      {
        key: "image",
        label: l("Background image link (optional)", "背景图片链接（可选）"),
        kind: "plain",
        format: "image",
      },
      {
        key: "photo",
        label: l("Your photo link (personal sites, optional)", "您的照片链接（个人网站，可选）"),
        kind: "plain",
        format: "image",
        hint: l("Shown as a round photo above your greeting. Leave empty to show your initials.", "以圆形照片显示在问候语上方。留空则显示姓名缩写。"),
      },
      {
        key: "rating",
        label: l("Google rating (optional)", "Google 评分（可选）"),
        kind: "plain",
        hint: l("For example 4.8. Use your real rating; leave empty to hide.", "例如 4.8。请填写真实评分；留空则不显示。"),
      },
      { key: "ratingCount", label: l("Number of Google reviews (optional)", "Google 评价数量（可选）"), kind: "plain" },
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
    icon: "about",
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
    icon: "services",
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
    icon: "team",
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
          { key: "photo", label: l("Photo link (optional)", "照片链接（可选）"), kind: "plain", format: "image" },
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
    icon: "reviews",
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
    icon: "gallery",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      {
        key: "items",
        label: l("Photos", "照片"),
        kind: "list",
        itemLabel: l("Photo", "照片"),
        fields: [
          { key: "url", label: l("Image link", "图片链接"), kind: "plain", format: "image" },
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
    icon: "hours",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      { key: "address", label: l("Address", "地址"), kind: "long" },
      {
        key: "mapUrl",
        label: l("Google Maps link", "Google 地图链接"),
        kind: "plain",
        format: "link",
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
    icon: "contact",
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
    icon: "legal",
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
    icon: "announce",
    fields: [
      { key: "text", label: l("Announcement", "公告内容"), kind: "text" },
      { key: "linkText", label: l("Link text (optional)", "链接文字（可选）"), kind: "text" },
      {
        key: "linkUrl",
        label: l("Link address (optional)", "链接地址（可选）"),
        kind: "plain",
        format: "link",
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
    icon: "offer",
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
    icon: "trust",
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
          { key: "logo", label: l("Logo image link (optional)", "标志图片链接（可选）"), kind: "plain", format: "image" },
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
    blurb: l("Fold-out answers; the chat assistant uses them too", "可展开的问答；聊天助手也会参考"),
    icon: "faq",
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
    icon: "locations",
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
  {
    type: "timetable",
    label: l("Timetable", "时间表"),
    blurb: l("Classes, sessions or slots by day and time", "按日期和时间列出课程、场次或时段"),
    icon: "booking",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      { key: "note", label: l("Line under the heading (optional)", "标题下方说明（可选）"), kind: "text" },
      {
        key: "rows",
        label: l("Sessions", "场次"),
        kind: "list",
        itemLabel: l("Session", "场次"),
        fields: [
          { key: "name", label: l("What it is", "名称"), kind: "text" },
          { key: "day", label: l("Day", "日期"), kind: "text" },
          { key: "time", label: l("Time", "时间"), kind: "plain" },
          { key: "who", label: l("With (optional)", "负责人（可选）"), kind: "plain" },
        ],
        newItem: () => ({ name: l("New session", "新场次"), day: l("Monday", "星期一"), time: "7pm – 8pm", who: "" }),
      },
    ],
    create: () => ({
      title: l("Timetable", "时间表"),
      note: l("", ""),
      rows: [
        { id: newId(), name: l("Session one", "场次一"), day: l("Monday", "星期一"), time: "7pm – 8pm", who: "" },
        { id: newId(), name: l("Session two", "场次二"), day: l("Wednesday", "星期三"), time: "7pm – 8pm", who: "" },
        { id: newId(), name: l("Session three", "场次三"), day: l("Saturday", "星期六"), time: "10am – 11am", who: "" },
      ],
    }),
  },
  {
    type: "payment",
    label: l("How to pay", "付款方式"),
    blurb: l("PayNow details, your QR code and other ways to pay", "PayNow 资料、收款码和其他付款方式"),
    icon: "pay",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      { key: "intro", label: l("Intro line", "简介"), kind: "long" },
      { key: "payee", label: l("Name customers will see when paying", "顾客付款时看到的收款名称"), kind: "plain" },
      { key: "paynow", label: l("PayNow UEN or mobile number", "PayNow UEN 或手机号码"), kind: "plain" },
      {
        key: "qr",
        label: l("PayNow QR image link (optional)", "PayNow 收款码图片链接（可选）"),
        kind: "plain",
        format: "image",
        hint: l("Save the QR from your banking app and paste a link to the image.", "从银行应用保存收款码，然后粘贴图片链接。"),
      },
      {
        key: "methods",
        label: l("Other ways to pay", "其他付款方式"),
        kind: "list",
        itemLabel: l("Method", "方式"),
        fields: [
          { key: "name", label: l("Method", "方式"), kind: "text" },
          { key: "detail", label: l("Details (optional)", "说明（可选）"), kind: "text" },
        ],
        newItem: () => ({ name: l("Cash", "现金"), detail: l("", "") }),
      },
      { key: "after", label: l("What to do after paying", "付款后的步骤"), kind: "long" },
    ],
    create: () => ({
      title: l("How to pay", "付款方式"),
      intro: l("Pay by PayNow, or choose another way below.", "可使用 PayNow 付款，或选择以下其他方式。"),
      payee: "",
      paynow: "",
      qr: "",
      methods: [
        { id: newId(), name: l("Cash", "现金"), detail: l("At our outlet", "到店支付") },
        { id: newId(), name: l("Bank transfer", "银行转账"), detail: l("Ask us for account details", "请向我们索取帐户资料") },
      ],
      after: l("Send us a screenshot of the payment so we can confirm your order.", "付款后请把截图发给我们，以便确认您的订单。"),
    }),
  },
  {
    type: "links",
    label: l("Links", "链接"),
    blurb: l("Buttons to your profiles, CV, shop or email", "通往个人主页、简历、店铺或电邮的按钮"),
    icon: "link",
    fields: [
      { key: "title", label: l("Heading (optional)", "标题（可选）"), kind: "text" },
      {
        key: "items",
        label: l("Links", "链接"),
        kind: "list",
        itemLabel: l("Link", "链接"),
        fields: [
          { key: "label", label: l("Button text", "按钮文字"), kind: "text" },
          { key: "url", label: l("Address", "地址"), kind: "plain", format: "link", hint: l("A web address or an email address.", "网址或电邮地址。") },
        ],
        newItem: () => ({ label: l("My link", "我的链接"), url: "" }),
      },
    ],
    create: () => ({
      title: l("Find me here", "在这里找到我"),
      items: [
        { id: newId(), label: l("LinkedIn", "领英"), url: "" },
        { id: newId(), label: l("Email me", "给我发电邮"), url: "" },
      ],
    }),
  },
  {
    type: "experience",
    label: l("Experience and education", "经历与教育"),
    blurb: l("Jobs, studies and roles, newest first", "工作、学习和职务，由近到远"),
    icon: "work",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      {
        key: "items",
        label: l("Entries", "条目"),
        kind: "list",
        itemLabel: l("Entry", "条目"),
        fields: [
          { key: "role", label: l("Role or course", "职位或课程"), kind: "text" },
          { key: "org", label: l("Company or school", "公司或学校"), kind: "text" },
          { key: "period", label: l("When", "时间"), kind: "plain", hint: l("For example 2021 – now.", "例如 2021 – 至今。") },
          { key: "desc", label: l("What you did (optional)", "做了什么（可选）"), kind: "long" },
        ],
        newItem: () => ({ role: l("Your role", "您的职位"), org: l("Company or school", "公司或学校"), period: "", desc: l("", "") }),
      },
    ],
    create: () => ({
      title: l("Experience", "经历"),
      items: [
        { id: newId(), role: l("Your role", "您的职位"), org: l("Company or school", "公司或学校"), period: "2022 – now", desc: l("One or two lines about what you did.", "用一两句话说明您做了什么。") },
        { id: newId(), role: l("Your role", "您的职位"), org: l("Company or school", "公司或学校"), period: "2019 – 2022", desc: l("One or two lines about what you did.", "用一两句话说明您做了什么。") },
      ],
    }),
  },
  {
    type: "projects",
    label: l("Projects and work", "项目与作品"),
    blurb: l("Things you made, with a picture and a link", "您的作品，可附图片和链接"),
    icon: "layers",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      {
        key: "items",
        label: l("Projects", "项目"),
        kind: "list",
        itemLabel: l("Project", "项目"),
        fields: [
          { key: "name", label: l("Name", "名称"), kind: "text" },
          { key: "desc", label: l("What it is", "简介"), kind: "long" },
          { key: "url", label: l("Link (optional)", "链接（可选）"), kind: "plain", format: "link" },
          { key: "image", label: l("Image link (optional)", "图片链接（可选）"), kind: "plain", format: "image" },
        ],
        newItem: () => ({ name: l("Project name", "项目名称"), desc: l("", ""), url: "", image: "" }),
      },
    ],
    create: () => ({
      title: l("Projects", "项目"),
      items: [
        { id: newId(), name: l("Project name", "项目名称"), desc: l("What it is and what you did on it.", "这是什么，以及您负责的部分。"), url: "", image: "" },
        { id: newId(), name: l("Project name", "项目名称"), desc: l("What it is and what you did on it.", "这是什么，以及您负责的部分。"), url: "", image: "" },
      ],
    }),
  },
  {
    type: "skills",
    label: l("Skills", "技能"),
    blurb: l("What you are good at, as short tags", "您的专长，以短标签显示"),
    icon: "tag",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      {
        key: "items",
        label: l("Skills", "技能"),
        kind: "list",
        itemLabel: l("Skill", "技能"),
        fields: [{ key: "name", label: l("Skill", "技能"), kind: "text" }],
        newItem: () => ({ name: l("A skill", "一项技能") }),
      },
    ],
    create: () => ({
      title: l("Skills", "技能"),
      items: [
        { id: newId(), name: l("A skill", "一项技能") },
        { id: newId(), name: l("Another skill", "另一项技能") },
      ],
    }),
  },
  {
    type: "posts",
    label: l("Writing and updates", "文章与动态"),
    blurb: l("A dated list of articles, talks, videos or news", "按日期列出文章、演讲、视频或近况"),
    icon: "about",
    fields: [
      { key: "title", label: l("Heading", "标题"), kind: "text" },
      {
        key: "items",
        label: l("Entries", "条目"),
        kind: "list",
        itemLabel: l("Entry", "条目"),
        fields: [
          { key: "date", label: l("Date", "日期"), kind: "plain", hint: l("For example 12 March 2026.", "例如 2026 年 3 月 12 日。") },
          { key: "name", label: l("Title", "标题"), kind: "text" },
          { key: "note", label: l("One line about it (optional)", "一句话说明（可选）"), kind: "text" },
          { key: "url", label: l("Link (optional)", "链接（可选）"), kind: "plain", format: "link" },
        ],
        newItem: () => ({ date: "", name: l("Title of the piece", "作品标题"), note: l("", ""), url: "" }),
      },
    ],
    create: () => ({
      title: l("Writing", "文章"),
      items: [
        { id: newId(), date: "", name: l("Title of the piece", "作品标题"), note: l("", ""), url: "" },
        { id: newId(), date: "", name: l("Title of the piece", "作品标题"), note: l("", ""), url: "" },
      ],
    }),
  },
];

export const BLOCK_MAP = Object.fromEntries(BLOCKS.map((b) => [b.type, b])) as Record<BlockType, BlockDef>;

/** Components that arrive in later phases; shown in the palette as "coming soon". */
export const COMING_SOON: { label: L; phase: number; icon: string }[] = [
  { label: l("Online booking with time slots", "在线预约时段"), phase: 3, icon: "booking" },
  { label: l("Card checkout", "刷卡结账"), phase: 3, icon: "pay" },
  { label: l("Product shop", "商品店铺"), phase: 3, icon: "shop" },
];

export const createBlock = (type: BlockType): Block => ({
  id: newId(),
  type,
  data: BLOCK_MAP[type].create(),
});

/**
 * What an owner ticks when creating a site: business needs, each of which
 * adds one or more components. The AI assistant is built from whatever is chosen.
 */
export interface Module {
  key: string;
  label: L;
  blurb: L;
  icon: string;
  blocks: BlockType[];
  on?: boolean;
}

export const MODULES: Module[] = [
  { key: "basics", label: l("Basic information", "基本信息"), blurb: l("Who you are, address and opening hours", "简介、地址和营业时间"), icon: "about", blocks: ["about", "hours"], on: true },
  { key: "prices", label: l("Price list", "价格表"), blurb: l("Services or products with prices", "服务或产品及价格"), icon: "services", blocks: ["services"], on: true },
  { key: "timetable", label: l("Timetable", "时间表"), blurb: l("Classes or sessions by day and time", "按日期和时间列出课程或场次"), icon: "booking", blocks: ["timetable"] },
  { key: "payment", label: l("Payment", "付款"), blurb: l("PayNow details and other ways to pay", "PayNow 资料和其他付款方式"), icon: "pay", blocks: ["payment"] },
  { key: "offer", label: l("First-visit offer", "首次体验优惠"), blurb: l("A trial or new-customer deal", "体验课或新客优惠"), icon: "offer", blocks: ["offer"] },
  { key: "faq", label: l("Questions and answers", "常见问题"), blurb: l("What customers always ask", "顾客常问的问题"), icon: "faq", blocks: ["faq"], on: true },
  { key: "team", label: l("Team", "团队"), blurb: l("The people customers will meet", "顾客将见到的团队成员"), icon: "team", blocks: ["team"] },
  { key: "reviews", label: l("Reviews and trust", "评价与信誉"), blurb: l("Customer reviews, licences and awards", "顾客评价、执照和奖项"), icon: "reviews", blocks: ["reviews", "trust"] },
  { key: "outlets", label: l("Outlets and map", "分店与地图"), blurb: l("More than one location", "多于一个地点"), icon: "locations", blocks: ["locations"] },
  { key: "enquiry", label: l("Enquiry form", "咨询表单"), blurb: l("Customers leave you a message", "顾客给您留言"), icon: "contact", blocks: ["contact"], on: true },
];

/** The order components appear on a new page, whatever order they were ticked in. */
export const PAGE_ORDER: BlockType[] = ["hero", "offer", "about", "skills", "experience", "projects", "posts", "services", "timetable", "team", "reviews", "trust", "faq", "payment", "locations", "hours", "links", "contact", "legal"];
