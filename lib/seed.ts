import { BlockType, SiteDoc, L, newId } from "./types";
import { createBlock, MODULES, PAGE_ORDER } from "./blocks";

const l = (en: string, zh: string): L => ({ en, zh });
const id = () => newId();

/**
 * Demo tenant. Tembusu Fight Lab is an invented business: the name, people,
 * prices, address and reviews are all sample content written for this demo.
 */
export const demoDoc = (name?: string): SiteDoc => ({
  name: name ? l(name, name) : l("Tembusu Fight Lab", "Tembusu 搏击工坊"),
  theme: { primary: "#0f766e", dark: false },
  whatsapp: "6500000000",
  whatsappMsg: l("Hi, I would like to book a trial class.", "您好，我想预约体验课。"),
  demo: true,
  blocks: [
    {
      id: id(),
      type: "announce",
      data: {
        text: l("New members: your first class is S$18, gloves included.", "新学员：首堂课 S$18，含拳套。"),
        linkText: l("Book a trial", "预约体验课"),
        linkUrl: "",
      },
    },
    {
      id: id(),
      type: "hero",
      data: {
        eyebrow: l("Boxing · Kickboxing · Muay Thai — Singapore", "拳击 · 踢拳 · 泰拳 — 新加坡"),
        title: l("Small classes. Real technique. No ego.", "小班教学，扎实技术，不讲架子。"),
        subtitle: l(
          "A friendly fight gym for complete beginners and returning fighters. Eight people per class, so your coach actually watches you.",
          "一间适合零基础和回归拳手的亲切拳馆。每班最多八人，教练真正看得到您的每个动作。"
        ),
        cta: l("Book a trial class", "预约体验课"),
        image: "",
      },
    },
    {
      id: id(),
      type: "about",
      data: {
        title: l("Why we started", "我们的初衷"),
        body: l(
          "We opened Tembusu Fight Lab because most gyms felt either too intimidating or too crowded to learn in. Here you get patient coaching, clean equipment and a room full of people who started exactly where you are.",
          "我们创办 Tembusu 搏击工坊，是因为多数拳馆不是让人望而却步，就是人多到学不到东西。在这里，您会得到耐心的指导、干净的器材，以及一群和您一样从零开始的伙伴。"
        ),
      },
    },
    {
      id: id(),
      type: "services",
      data: {
        title: l("Classes and prices", "课程与价格"),
        intro: l("All prices in Singapore dollars. Gloves are free to borrow.", "所有价格以新元计。拳套可免费借用。"),
        items: [
          { id: id(), name: l("Trial class", "体验课"), desc: l("Your first 60-minute group class, any discipline.", "首堂 60 分钟团体课，项目任选。"), price: "S$18" },
          { id: id(), name: l("Group class pack", "团体课配套"), desc: l("Eight group classes to use within two months.", "八堂团体课，两个月内有效。"), price: "S$216" },
          { id: id(), name: l("Unlimited month", "月度无限"), desc: l("Every group class on the timetable for 30 days.", "30 天内不限次数参加所有团体课。"), price: "S$188" },
          { id: id(), name: l("One-to-one coaching", "一对一私教"), desc: l("A 60-minute private session planned around your goal.", "60 分钟私人课程，按您的目标量身安排。"), price: "S$95" },
        ],
      },
    },
    {
      id: id(),
      type: "offer",
      data: {
        badge: l("First visit", "首次光临"),
        title: l("Trial class for S$18", "体验课 S$18"),
        body: l("One 60-minute group class in any discipline, with loan gloves and wraps. Stay after for a chat with your coach about where to start.", "一堂 60 分钟团体课，项目任选，含借用拳套和绑手带。课后可与教练聊聊从哪里开始。"),
        price: "S$18",
        was: "S$27",
        cta: l("Book my trial", "预约体验课"),
        terms: l("New members only. One trial per person.", "仅限新学员，每人一次。"),
      },
    },
    {
      id: id(),
      type: "team",
      data: {
        title: l("Your coaches", "教练团队"),
        items: [
          { id: id(), name: "Coach Mei", role: l("Boxing and kickboxing", "拳击与踢拳"), bio: l("Twelve years of coaching. Known for fixing footwork in one session.", "十二年执教经验，擅长一堂课纠正步法。"), photo: "" },
          { id: id(), name: "Coach Arjun", role: l("Muay Thai", "泰拳"), bio: l("Former amateur competitor who loves teaching first-timers.", "前业余选手，最喜欢带新手入门。"), photo: "" },
          { id: id(), name: "Coach Dani", role: l("Strength and conditioning", "体能训练"), bio: l("Builds the engine behind your punches.", "为您的出拳打造强劲体能。"), photo: "" },
        ],
      },
    },
    {
      id: id(),
      type: "gallery",
      data: {
        title: l("Inside the lab", "工坊一览"),
        items: [
          { id: id(), url: "/demo/ring.svg", caption: l("The training floor", "训练区") },
          { id: id(), url: "/demo/bags.svg", caption: l("Heavy bag row", "沙包区") },
          { id: id(), url: "/demo/gloves.svg", caption: l("Loan gloves, cleaned daily", "每日清洁的借用拳套") },
        ],
      },
    },
    {
      id: id(),
      type: "reviews",
      data: {
        title: l("What members say", "学员评价"),
        items: [
          { id: id(), quote: l("Sample review: I had never thrown a punch before. Three months in, I look forward to every class.", "示例评价：我以前从没打过拳。三个月后，我每堂课都很期待。"), author: "Sample member A", rating: 5 },
          { id: id(), quote: l("Sample review: Small classes make a huge difference. The coaches remember what you worked on last week.", "示例评价：小班教学差别很大。教练记得您上周练过什么。"), author: "Sample member B", rating: 5 },
          { id: id(), quote: l("Sample review: Clean, friendly and properly technical.", "示例评价：干净、亲切，而且技术讲解到位。"), author: "Sample member C", rating: 4 },
        ],
      },
    },
    {
      id: id(),
      type: "trust",
      data: {
        title: l("Why train with us", "选择我们的理由"),
        items: [
          { id: id(), name: l("Sample badge: first-aid trained coaches", "示例标志：教练均受急救训练"), detail: l("Replace with your real certificates", "请替换为您的真实证书"), logo: "" },
          { id: id(), name: l("Sample badge: eight people per class", "示例标志：每班最多八人"), detail: l("", ""), logo: "" },
          { id: id(), name: l("Sample badge: equipment cleaned daily", "示例标志：器材每日清洁"), detail: l("", ""), logo: "" },
        ],
      },
    },
    {
      id: id(),
      type: "faq",
      data: {
        title: l("Common questions", "常见问题"),
        items: [
          { id: id(), q: l("I have never trained before. Is that fine?", "我完全没有基础，可以吗？"), a: l("Yes. Every group class is open to complete beginners, and classes are capped at eight people so your coach can guide you.", "可以。所有团体课都欢迎零基础学员，每班最多八人，教练能照顾到每个人。") },
          { id: id(), q: l("What should I bring?", "需要带什么？"), a: l("Comfortable sports clothes, a water bottle and a small towel. Gloves and wraps are free to borrow.", "舒适的运动服、水瓶和小毛巾。拳套和绑手带可免费借用。") },
          { id: id(), q: l("Can I cancel a class?", "可以取消课程吗？"), a: l("Cancel at least 12 hours before the class and it goes back into your pack.", "开课前至少 12 小时取消，课程会退回您的配套。") },
        ],
      },
    },
    {
      id: id(),
      type: "hours",
      data: {
        title: l("Find us", "到访我们"),
        address: l("12 Demo Lane, #02-01, Singapore 000000", "新加坡 Demo Lane 12 号 #02-01，邮区 000000"),
        mapUrl: "",
        rows: [
          { id: id(), days: l("Monday – Friday", "星期一至星期五"), time: "7am – 10pm" },
          { id: id(), days: l("Saturday", "星期六"), time: "9am – 6pm" },
          { id: id(), days: l("Sunday", "星期日"), time: "9am – 1pm" },
        ],
      },
    },
    {
      id: id(),
      type: "contact",
      data: {
        title: l("Book a trial or ask a question", "预约体验课或提问"),
        intro: l("Tell us which discipline you are curious about. We reply within one working day.", "告诉我们您对哪个项目感兴趣。我们会在一个工作日内回复。"),
        email: "hello@tembusu-demo.example",
        phone: "",
      },
    },
    createBlock("legal"),
  ],
  chat: {
    enabled: true,
    greeting: l("Hi! Ask me about classes, prices or how to get started.", "您好！可以问我课程、价格或如何开始。"),
    notes: [
      { id: id(), title: "What to bring", body: "Wear comfortable sports clothes and bring a water bottle and a small towel. Gloves and wraps are free to borrow. Train barefoot on the mats." },
      { id: id(), title: "Cancelling a class", body: "Cancel at least 12 hours before the class starts and the class goes back into your pack. Later cancellations and no-shows use up the class." },
      { id: id(), title: "Beginners and age", body: "Complete beginners are welcome in every group class. Members must be 16 or older. Under-18s need a parent or guardian to sign the waiver." },
    ],
  },
});

export const blankDoc = (name: string): SiteDoc => ({
  name: { en: name, zh: name },
  theme: { primary: "#2563eb", dark: false },
  whatsapp: "",
  demo: false,
  blocks: [],
});

export const starterDoc = (name: string): SiteDoc => ({
  ...blankDoc(name),
  chat: {
    enabled: true,
    greeting: { en: "Hi! Ask me anything about us.", zh: "您好！有什么想了解的，尽管问我。" },
    notes: [],
  },
  blocks: [createBlock("hero"), createBlock("about"), createBlock("services"), createBlock("hours"), createBlock("contact")],
});

/**
 * One person's own site. It starts with only a welcome banner: the AI builder
 * asks who they are and adds the rest (about, experience, projects, links).
 */
export const personalDoc = (name: string): SiteDoc => {
  const hero = createBlock("hero");
  hero.data = {
    ...hero.data,
    eyebrow: l("", ""),
    title: l(`Hi, I'm ${name}`, `你好，我是 ${name}`),
    subtitle: l("[What you do, in one line]", "［用一句话介绍您做什么］"),
    cta: l("Get in touch", "联系我"),
  };
  return {
    ...blankDoc(name),
    kind: "personal",
    theme: { primary: "#4f46e5", dark: false },
    blocks: [hero],
    chat: { enabled: true, greeting: l(`Hi! Ask me anything about ${name}.`, `您好！关于 ${name}，有什么想了解的尽管问。`), notes: [] },
  };
};

/** Wording the AI wrote for a new site: per-component data plus a few site-wide lines. */
export interface Draft {
  colour?: string;
  whatsappMsg?: L;
  greeting?: L;
  data: Partial<Record<BlockType, Record<string, unknown>>>;
}

/**
 * Builds a new site from the business needs the owner ticked. The chat
 * assistant is switched on from the start: it answers from these components.
 */
export function moduleDoc(name: string, moduleKeys: string[], draft?: Draft): SiteDoc {
  const wanted = new Set<BlockType>(["hero", "legal"]);
  for (const m of MODULES) if (moduleKeys.includes(m.key)) m.blocks.forEach((b) => wanted.add(b));
  const base = starterDoc(name);
  return {
    ...base,
    theme: { primary: draft?.colour ?? base.theme.primary, dark: false },
    ...(draft?.whatsappMsg ? { whatsappMsg: draft.whatsappMsg } : {}),
    blocks: PAGE_ORDER.filter((t) => wanted.has(t)).map((t) => {
      const b = createBlock(t);
      return { ...b, data: { ...b.data, ...(draft?.data[t] ?? {}) } };
    }),
    chat: { enabled: true, greeting: draft?.greeting ?? base.chat!.greeting, notes: [] },
  };
}
