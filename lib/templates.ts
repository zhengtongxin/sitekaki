import { Block, BlockType, L, SiteDoc, Theme, newId } from "./types";
import { createBlock } from "./blocks";

/*
 * Industry starter templates. Each is a pure function of the site name and
 * returns a complete bilingual SiteDoc with fresh ids on every call.
 *
 * Facts only the owner knows (prices, address, phone, hours, names, reviews)
 * are written in [brackets] / ［方括号］ so the publish check flags them.
 * No real businesses, people, addresses, phone numbers or photos.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

const l = (en: string, zh: string): L => ({ en, zh });

/** A section from the registry, with its starting data overridden. */
const sec = (type: BlockType, data: Record<string, any>): Block => {
  const b = createBlock(type);
  return { ...b, data: { ...b.data, ...data } };
};

/** List items with fresh ids. */
const items = (...rows: Record<string, any>[]) => rows.map((r) => ({ id: newId(), ...r }));

const note = (title: string, body: string) => ({ id: newId(), title, body });

/** Privacy notice plus terms suited to the template. */
const legal = (termsEn: string, termsZh: string): Block =>
  sec("legal", {
    title: l("The fine print", "条款细则"),
    items: items(
      {
        name: l("Privacy notice", "隐私声明"),
        body: l(
          "We collect your name and contact details only to reply to your enquiry or booking. We do not sell or share them. To see or delete your data, email [your contact email]. [Check this notice against Singapore's PDPA or Malaysia's PDPA before you publish.]",
          "我们仅为回复您的咨询或预约而收集您的姓名和联系方式，不会出售或分享。如需查看或删除您的资料，请发电邮至［您的联系电邮］。［发布前请对照新加坡或马来西亚的《个人资料保护法》核对此声明。］"
        ),
      },
      { name: l("Terms", "条款"), body: l(termsEn, termsZh) }
    ),
  });

const contact = (title: L, intro: L): Block => sec("contact", { title, intro, email: "", phone: "" });

/* ---------------------------------------------------------------- café / bakery */

const cafe = (name: string): SiteDoc => ({
  name: l(name, name),
  theme: { primary: "#92400e", dark: false, font: "serif", radius: "soft", hero: "wash" },
  whatsapp: "",
  whatsappMsg: l("Hi, I would like to order a cake.", "您好，我想订一个蛋糕。"),
  demo: false,
  blocks: [
    sec("announce", {
      text: l("Whole cakes need [2 days'] notice. Order by WhatsApp or the form below.", "整个蛋糕需提前［2 天］预订。可通过 WhatsApp 或下方表单下单。"),
      linkText: l("Order a cake", "预订蛋糕"),
      linkUrl: "",
    }),
    sec("hero", {
      eyebrow: l("Café and bakery · [Your neighbourhood]", "咖啡馆与烘焙坊 · ［您的社区］"),
      title: l("Fresh bakes every morning, good coffee all day", "每天早上新鲜出炉，咖啡全天供应"),
      subtitle: l(
        "A small neighbourhood café baking bread, pastries and cakes in-house. Come in for breakfast, stay for a slice.",
        "一家小小的社区咖啡馆，面包、糕点和蛋糕都在店里亲手烘焙。来吃早餐，再留下来尝一块蛋糕。"
      ),
      cta: l("See the menu", "查看菜单"),
    }),
    sec("about", {
      title: l("Baked here, by hand", "店内手工烘焙"),
      body: l(
        "We started [year] with one oven and a handful of recipes. Everything on the counter is still baked here each morning, in small batches, so some favourites sell out early.\n\n[Add a line about what makes your café yours: a family recipe, a local ingredient, the people behind the counter.]",
        "我们于［年份］开业，起初只有一台烤箱和几个食谱。柜台上的每样东西，至今仍是每天早上在店里小批量烘焙，所以有些人气款会提早售完。\n\n［加一句属于您的特色：家传食谱、本地食材，或柜台后的人。］"
      ),
    }),
    sec("services", {
      title: l("On the menu", "菜单"),
      intro: l("A selection; the counter changes daily.", "部分品项；柜台每日更新。"),
      items: items(
        { name: l("Kopi, teh and espresso drinks", "咖啡、茶和意式咖啡"), desc: l("Local coffee and tea, or espresso drinks with fresh milk or oat milk.", "本地咖啡和茶，或以鲜奶、燕麦奶调制的意式咖啡。"), price: "S$[00]+" },
        { name: l("Breakfast set", "早餐套餐"), desc: l("Toast or a pastry with soft-boiled eggs and a hot drink.", "吐司或一份糕点，配半熟蛋和一杯热饮。"), price: "[S$00]" },
        { name: l("Pastries of the day", "每日糕点"), desc: l("Croissants, buns and tarts, baked each morning.", "可颂、面包和挞，每天早上新鲜烘焙。"), price: "S$[00]+" },
        { name: l("Whole cakes", "整个蛋糕"), desc: l("For birthdays and gatherings. Order ahead and pick up at the café.", "适合生日和聚会。请提前预订，到店自取。"), price: "S$[00]+" }
      ),
    }),
    sec("reviews", {
      title: l("What customers say", "顾客怎么说"),
      items: items(
        { quote: l("[Paste a real customer review, with their permission.]", "［在此粘贴真实的顾客评价，并先征得对方同意。］"), author: "[Customer name / 顾客姓名]", rating: 5 },
        { quote: l("[Paste a real customer review, with their permission.]", "［在此粘贴真实的顾客评价，并先征得对方同意。］"), author: "[Customer name / 顾客姓名]", rating: 5 }
      ),
    }),
    sec("faq", {
      title: l("Common questions", "常见问题"),
      items: items(
        { q: l("How early do I need to order a cake?", "蛋糕需要提前多久预订？"), a: l("Please order at least [2 days] ahead. For large or custom cakes, ask us at least [1 week] ahead.", "请至少提前［2 天］预订。大型或定制蛋糕请至少提前［1 周］询问。") },
        { q: l("Do you have vegetarian or halal options?", "有素食或清真选择吗？"), a: l("[Say what you offer, and whether you are certified. Only state a certification you actually hold.]", "［说明您提供的选择，以及是否已获认证。只写您真正持有的认证。］") },
        { q: l("Can I reserve a table?", "可以订位吗？"), a: l("[Say whether you take reservations, and for how many people.]", "［说明是否接受订位，以及可容纳多少人。］") }
      ),
    }),
    sec("hours", {
      title: l("Visit us", "欢迎光临"),
      address: l("[Street address, unit number, postal code]", "［街道地址、单位号码、邮区编号］"),
      mapUrl: "",
      rows: items(
        { days: l("Tuesday – Friday", "星期二至星期五"), time: "[7:30am – 5pm]" },
        { days: l("Saturday – Sunday", "星期六至星期日"), time: "[8am – 4pm]" },
        { days: l("Monday", "星期一"), time: "[Closed / 休息]" }
      ),
    }),
    contact(l("Order a cake or ask us anything", "预订蛋糕或向我们提问"), l("Tell us the date, size and flavour you have in mind. We reply within one working day.", "告诉我们日期、尺寸和想要的口味。我们会在一个工作日内回复。")),
    legal(
      "Cake orders are confirmed once the deposit of [amount] is paid. Cancel at least [2 days] before pick-up for a full refund.",
      "支付［金额］订金后，蛋糕订单即告确认。取货前至少［2 天］取消可获全额退款。"
    ),
  ],
  chat: {
    enabled: true,
    greeting: l(`Hi! Ask me about ${name}'s menu, opening hours or cake orders.`, `您好！可以问我关于 ${name} 的菜单、营业时间或蛋糕预订。`),
    notes: [
      note("Cake orders / 蛋糕预订", "Whole cakes need [2 days'] notice. Sizes: [list sizes]. Deposit: [amount]. Pick-up only, no delivery [or say how delivery works].\n\n整个蛋糕需提前［2 天］预订。尺寸：［列出尺寸］。订金：［金额］。仅限自取［或说明送货方式］。"),
      note("Dietary needs / 饮食需求", "[Which items are eggless, nut-free or vegetarian. Say clearly that the kitchen handles nuts, eggs and dairy if it does.]\n\n［哪些品项不含蛋、不含坚果或是素食。若厨房会处理坚果、蛋和奶制品，请清楚说明。］"),
    ],
  },
});

/* ---------------------------------------------------------------- tuition centre */

const tuition = (name: string): SiteDoc => ({
  name: l(name, name),
  theme: { primary: "#1d4ed8", dark: false, font: "rounded", radius: "soft", hero: "solid" },
  whatsapp: "",
  whatsappMsg: l("Hi, I would like to ask about classes for my child.", "您好，我想咨询孩子的课程。"),
  demo: false,
  blocks: [
    sec("hero", {
      eyebrow: l("Tuition centre · Primary and secondary · [Your neighbourhood]", "补习中心 · 小学与中学 · ［您的社区］"),
      title: l("Small classes that help your child understand, not just memorise", "小班教学，帮助孩子真正理解，而不只是死记"),
      subtitle: l(
        "Weekly classes in [subjects] for [levels], with at most [8] students per class and regular updates for parents.",
        "为［年级］学生开设［科目］每周课程，每班最多［8］人，并定期向家长汇报进度。"
      ),
      cta: l("Book a trial lesson", "预约试听课"),
    }),
    sec("about", {
      title: l("How we teach", "我们的教学方式"),
      body: l(
        "Every lesson starts with what your child already knows and builds from there. Teachers keep notes on each student and share them with parents [every month].\n\n[Add a line about your teachers' background and how long you have been teaching.]",
        "每堂课都从孩子已掌握的内容出发，循序渐进。老师会为每位学生记录学习情况，并［每月］与家长分享。\n\n［加一句介绍老师的背景，以及您执教多久。］"
      ),
    }),
    sec("offer", {
      badge: l("New students", "新生"),
      title: l("Trial lesson", "试听课"),
      body: l("One full lesson in the class that suits your child's level, and a short chat with the teacher afterwards.", "在适合孩子程度的班级上一堂完整的课，课后与老师简短交流。"),
      price: "[S$00]",
      was: "",
      cta: l("Book a trial lesson", "预约试听课"),
      terms: l("One trial per student. Subject to seats available.", "每位学生限一次，视名额而定。"),
    }),
    sec("services", {
      title: l("Classes and fees", "课程与学费"),
      intro: l("Monthly fees, for four lessons a month.", "以下为月费，每月四堂课。"),
      items: items(
        { name: l("Primary [subject]", "小学［科目］"), desc: l("[Levels]. Weekly 90-minute class.", "［年级］。每周一堂，每堂 90 分钟。"), price: "[S$00]" },
        { name: l("Secondary [subject]", "中学［科目］"), desc: l("[Levels]. Weekly 2-hour class.", "［年级］。每周一堂，每堂 2 小时。"), price: "[S$00]" },
        { name: l("Exam preparation", "考前冲刺"), desc: l("Timed practice papers and review before [exam].", "［考试］前的限时模拟练习和讲解。"), price: "[S$00]" }
      ),
    }),
    sec("timetable", {
      title: l("Weekly timetable", "每周时间表"),
      note: l("Please arrive 5 minutes early. Times may change during school holidays.", "请提前 5 分钟到达。学校假期期间时间可能调整。"),
      rows: items(
        { name: l("Primary [subject]", "小学［科目］"), day: l("Tuesday", "星期二"), time: "[4pm – 5:30pm]", who: "[Teacher / 老师]" },
        { name: l("Secondary [subject]", "中学［科目］"), day: l("Thursday", "星期四"), time: "[6pm – 8pm]", who: "[Teacher / 老师]" },
        { name: l("Exam preparation", "考前冲刺"), day: l("Saturday", "星期六"), time: "[10am – 12pm]", who: "[Teacher / 老师]" }
      ),
    }),
    sec("team", {
      title: l("Our teachers", "我们的老师"),
      items: items(
        { name: "Name", role: l("[Subject] teacher", "［科目］老师"), bio: l("[Qualifications and years of teaching.]", "［学历与教学年资。］"), photo: "" },
        { name: "Name", role: l("[Subject] teacher", "［科目］老师"), bio: l("[Qualifications and years of teaching.]", "［学历与教学年资。］"), photo: "" }
      ),
    }),
    sec("reviews", {
      title: l("What parents say", "家长评价"),
      items: items(
        { quote: l("[Paste a real review from a parent, with their permission.]", "［在此粘贴家长的真实评价，并先征得对方同意。］"), author: "[Parent's name / 家长姓名]", rating: 5 },
        { quote: l("[Paste a real review from a parent, with their permission.]", "［在此粘贴家长的真实评价，并先征得对方同意。］"), author: "[Parent's name / 家长姓名]", rating: 5 }
      ),
    }),
    sec("faq", {
      title: l("Questions parents ask", "家长常见问题"),
      items: items(
        { q: l("What if my child misses a lesson?", "孩子缺课怎么办？"), a: l("[Say whether you offer a replacement class, and how much notice you need.]", "［说明是否提供补课，以及需要提前多久通知。］") },
        { q: l("How do you keep parents updated?", "如何让家长了解进度？"), a: l("We send a short progress note [every month] by WhatsApp, and you can ask for a call with the teacher at any time.", "我们［每月］通过 WhatsApp 发送简短的进度报告，您也可以随时要求与老师通话。") },
        { q: l("Is there a registration fee?", "需要报名费吗？"), a: l("[State any registration or material fee, or say there is none.]", "［说明报名费或教材费，或注明没有。］") }
      ),
    }),
    sec("hours", {
      title: l("Find us", "我们的位置"),
      address: l("[Street address, unit number, postal code]", "［街道地址、单位号码、邮区编号］"),
      mapUrl: "",
      rows: items(
        { days: l("Monday – Friday", "星期一至星期五"), time: "[2pm – 9pm]" },
        { days: l("Saturday – Sunday", "星期六至星期日"), time: "[9am – 5pm]" }
      ),
    }),
    contact(l("Ask about a class", "咨询课程"), l("Tell us your child's level and subject. We will suggest a class and a trial date.", "告诉我们孩子的年级和科目，我们会推荐合适的班级和试听日期。")),
    legal(
      "Fees are paid at the start of each month. Give [one month's] notice to withdraw. [Add your replacement-class policy.]",
      "学费须于每月初缴付。退学请提前［一个月］通知。［请补充您的补课政策。］"
    ),
  ],
  chat: {
    enabled: true,
    greeting: l("Hi! Ask me about classes, fees or booking a trial lesson.", "您好！可以问我课程、学费或预约试听课。"),
    notes: [
      note("Class sizes and levels / 班级人数与年级", "At most [8] students per class. Levels taught: [list levels]. Students are placed after the trial lesson.\n\n每班最多［8］人。教授年级：［列出年级］。试听课后安排合适班级。"),
      note("Replacement classes / 补课", "[How many replacement classes a month, and how much notice is needed.]\n\n［每月可补课几次，以及需要提前多久通知。］"),
    ],
  },
});

/* ---------------------------------------------------------------- hair and beauty salon */

const salon = (name: string): SiteDoc => ({
  name: l(name, name),
  theme: { primary: "#be185d", dark: false, font: "sans", radius: "round", hero: "plain" },
  whatsapp: "",
  whatsappMsg: l("Hi, I would like to book an appointment.", "您好，我想预约。"),
  demo: false,
  blocks: [
    sec("hero", {
      eyebrow: l("Hair and beauty salon · [Your neighbourhood]", "美发美容沙龙 · ［您的社区］"),
      title: l("Unhurried appointments, and a look that suits you", "从容不赶时间，打造适合您的造型"),
      subtitle: l(
        "Cuts, colour and treatments by stylists who listen first. Book ahead and we will have your chair ready.",
        "剪发、染发和护理，由先倾听再动手的发型师为您服务。提前预约，我们为您留好位子。"
      ),
      cta: l("Book an appointment", "预约服务"),
    }),
    sec("services", {
      title: l("Services and prices", "服务与价格"),
      intro: l("Prices depend on hair length. Your stylist confirms the price before starting.", "价格视头发长度而定，发型师会在开始前与您确认。"),
      items: items(
        { name: l("Cut and blow-dry", "剪发与吹整"), desc: l("Consultation, wash, cut and styling.", "咨询、洗发、剪发和造型。"), price: "S$[00]+" },
        { name: l("Colour", "染发"), desc: l("Full colour or root touch-up.", "全头染发或补染发根。"), price: "S$[00]+" },
        { name: l("Highlights", "挑染"), desc: l("Partial or full highlights, toner included.", "局部或全头挑染，含调色。"), price: "S$[00]+" },
        { name: l("Hair treatment", "护发疗程"), desc: l("A conditioning treatment for dry or coloured hair.", "为干燥或染后的头发做深层护理。"), price: "[S$00]" },
        { name: l("Facial", "面部护理"), desc: l("A 60-minute cleansing and moisturising facial.", "60 分钟清洁与保湿面部护理。"), price: "[S$00]" }
      ),
    }),
    sec("offer", {
      badge: l("First visit", "首次光临"),
      title: l("New-client welcome", "新客礼遇"),
      body: l("[Describe your first-visit deal, for example a discount on your first cut.]", "［说明您的首次光临优惠，例如首次剪发折扣。］"),
      price: "[S$00]",
      was: "[S$00]",
      cta: l("Book my first visit", "预约首次服务"),
      terms: l("New clients only. One per person.", "仅限新顾客，每人一次。"),
    }),
    sec("team", {
      title: l("Our stylists", "我们的发型师"),
      items: items(
        { name: "Name", role: l("Senior stylist", "资深发型师"), bio: l("[What they are known for and years of experience.]", "［擅长什么，以及从业年资。］"), photo: "" },
        { name: "Name", role: l("Colourist", "染发师"), bio: l("[What they are known for and years of experience.]", "［擅长什么，以及从业年资。］"), photo: "" }
      ),
    }),
    sec("reviews", {
      title: l("What clients say", "顾客评价"),
      items: items(
        { quote: l("[Paste a real client review, with their permission.]", "［在此粘贴真实的顾客评价，并先征得对方同意。］"), author: "[Client name / 顾客姓名]", rating: 5 },
        { quote: l("[Paste a real client review, with their permission.]", "［在此粘贴真实的顾客评价，并先征得对方同意。］"), author: "[Client name / 顾客姓名]", rating: 5 }
      ),
    }),
    sec("faq", {
      title: l("Common questions", "常见问题"),
      items: items(
        { q: l("Do I need to book ahead?", "需要提前预约吗？"), a: l("We recommend booking. Walk-ins are welcome when a chair is free.", "建议提前预约。有空位时也欢迎直接到店。") },
        { q: l("What if I am late or need to cancel?", "迟到或需要取消怎么办？"), a: l("Please let us know at least [24 hours] ahead. [Say what happens with late arrivals.]", "请至少提前［24 小时］通知我们。［说明迟到的处理方式。］") },
        { q: l("Do you do a patch test for colour?", "染发前会做皮肤测试吗？"), a: l("[Say when and how you do patch tests before colour.]", "［说明染发前何时、如何做皮肤测试。］") }
      ),
    }),
    sec("hours", {
      title: l("Visit the salon", "到店"),
      address: l("[Street address, unit number, postal code]", "［街道地址、单位号码、邮区编号］"),
      mapUrl: "",
      rows: items(
        { days: l("Tuesday – Sunday", "星期二至星期日"), time: "[11am – 8pm]" },
        { days: l("Monday", "星期一"), time: "[Closed / 休息]" }
      ),
    }),
    sec("payment", {
      title: l("How to pay", "付款方式"),
      intro: l("Pay at the counter after your appointment.", "服务结束后在柜台付款。"),
      payee: "[PayNow name / 收款名称]",
      paynow: "[UEN or mobile / UEN 或手机号码]",
      qr: "",
      methods: items(
        { name: l("Cash", "现金"), detail: l("At the counter", "柜台付款") },
        { name: l("Card", "银行卡"), detail: l("[Cards you accept]", "［您接受的卡种］") }
      ),
      after: l("Paying by PayNow? Show the confirmation screen at the counter.", "使用 PayNow 付款，请在柜台出示付款成功画面。"),
    }),
    contact(l("Book or ask a question", "预约或提问"), l("Tell us the service and a few times that suit you. We confirm by WhatsApp or email.", "告诉我们您想要的服务和方便的时间，我们会通过 WhatsApp 或电邮确认。")),
    legal(
      "Please give at least [24 hours'] notice to cancel or change an appointment. [Add your policy for late arrivals and no-shows.]",
      "取消或更改预约请至少提前［24 小时］通知。［请补充迟到和未到场的处理政策。］"
    ),
  ],
  chat: {
    enabled: true,
    greeting: l("Hi! Ask me about services, prices or booking an appointment.", "您好！可以问我服务项目、价格或预约。"),
    notes: [
      note("Booking and cancelling / 预约与取消", "Bookings by WhatsApp or the form. Cancel at least [24 hours] ahead. [What happens if a client is late.]\n\n可通过 WhatsApp 或表单预约。请至少提前［24 小时］取消。［顾客迟到的处理方式。］"),
      note("Products we use / 使用的产品", "[Brands and product lines you use, and whether clients can buy them at the salon.]\n\n［您使用的品牌和产品系列，以及顾客能否在店内购买。］"),
    ],
  },
});

/* ---------------------------------------------------------------- fitness / yoga studio */

const studio = (name: string): SiteDoc => ({
  name: l(name, name),
  theme: { primary: "#15803d", dark: false, font: "rounded", radius: "round", hero: "wash" },
  whatsapp: "",
  whatsappMsg: l("Hi, I would like to try a class.", "您好，我想体验一堂课。"),
  demo: false,
  blocks: [
    sec("announce", {
      text: l("New here? Your first class is [S$00].", "第一次来？首堂课只需［S$00］。"),
      linkText: l("Book a trial", "预约体验课"),
      linkUrl: "",
    }),
    sec("hero", {
      eyebrow: l("Yoga and fitness studio · [Your neighbourhood]", "瑜伽与健身工作室 · ［您的社区］"),
      title: l("Move well, at your own pace", "按自己的节奏，好好运动"),
      subtitle: l(
        "Small group classes in yoga, pilates and strength, for every level. Mats and props are provided; just bring water.",
        "瑜伽、普拉提和力量训练小班课，适合各种程度。我们提供瑜伽垫和辅具，您只需带水。"
      ),
      cta: l("Book a trial class", "预约体验课"),
    }),
    sec("offer", {
      badge: l("First visit", "首次光临"),
      title: l("Trial class", "体验课"),
      body: l("Any one group class on the timetable, with a quick chat with the instructor before you start.", "时间表上任选一堂团体课，开课前可与导师简短交流。"),
      price: "[S$00]",
      was: "[S$00]",
      cta: l("Book my trial", "预约体验课"),
      terms: l("New members only. One trial per person.", "仅限新会员，每人一次。"),
    }),
    sec("about", {
      title: l("A studio for real people", "为每个人而设的工作室"),
      body: l(
        "Classes are capped at [12] people so instructors can help with form. Beginners are always welcome, and every class offers easier and harder options.\n\n[Add a line about why you opened the studio.]",
        "每班最多［12］人，导师能照顾到每个人的动作。永远欢迎初学者，每堂课都提供简易与进阶的选择。\n\n［加一句介绍您开设工作室的原因。］"
      ),
    }),
    sec("timetable", {
      title: l("Weekly timetable", "每周时间表"),
      note: l("Please arrive 10 minutes early for your first class.", "首次上课请提前 10 分钟到达。"),
      rows: items(
        { name: l("Gentle yoga", "舒缓瑜伽"), day: l("Monday", "星期一"), time: "[7pm – 8pm]", who: "[Instructor / 导师]" },
        { name: l("Mat pilates", "垫上普拉提"), day: l("Wednesday", "星期三"), time: "[7pm – 8pm]", who: "[Instructor / 导师]" },
        { name: l("Strength basics", "力量基础"), day: l("Thursday", "星期四"), time: "[7:30pm – 8:30pm]", who: "[Instructor / 导师]" },
        { name: l("Weekend flow", "周末流瑜伽"), day: l("Saturday", "星期六"), time: "[9am – 10:15am]", who: "[Instructor / 导师]" }
      ),
    }),
    sec("services", {
      title: l("Passes and prices", "课程配套与价格"),
      intro: l("All passes can be used for any group class.", "所有配套均可用于任何团体课。"),
      items: items(
        { name: l("Single class", "单堂课"), desc: l("Drop in to any group class.", "任选一堂团体课。"), price: "[S$00]" },
        { name: l("10-class pack", "10 堂课配套"), desc: l("Use within [3 months].", "［3 个月］内有效。"), price: "[S$00]" },
        { name: l("Unlimited month", "月度无限"), desc: l("Every group class for 30 days.", "30 天内不限次数参加所有团体课。"), price: "[S$00]" },
        { name: l("Private session", "私人课程"), desc: l("One-to-one, planned around your goals.", "一对一，按您的目标安排。"), price: "[S$00]" }
      ),
    }),
    sec("team", {
      title: l("Your instructors", "导师团队"),
      items: items(
        { name: "Name", role: l("Yoga instructor", "瑜伽导师"), bio: l("[Certifications and teaching style.]", "［资格认证与教学风格。］"), photo: "" },
        { name: "Name", role: l("Pilates and strength instructor", "普拉提与力量训练导师"), bio: l("[Certifications and teaching style.]", "［资格认证与教学风格。］"), photo: "" }
      ),
    }),
    sec("faq", {
      title: l("Common questions", "常见问题"),
      items: items(
        { q: l("I am a complete beginner. Which class should I take?", "我完全没有基础，应该上哪堂课？"), a: l("[Name the class you recommend for beginners.] Tell the instructor it is your first time and they will offer easier options.", "［写出您推荐给初学者的课程。］告诉导师这是您第一次上课，导师会提供较简易的动作。") },
        { q: l("What should I bring?", "需要带什么？"), a: l("Comfortable clothes and a water bottle. Mats and props are provided. [Say whether you have showers and lockers.]", "舒适的衣服和水瓶。我们提供瑜伽垫和辅具。［说明是否有淋浴间和储物柜。］") },
        { q: l("How do I cancel a booking?", "如何取消预约？"), a: l("Cancel at least [12 hours] before the class and it goes back into your pass.", "开课前至少［12 小时］取消，课程会退回您的配套。") }
      ),
    }),
    sec("hours", {
      title: l("Find the studio", "工作室位置"),
      address: l("[Street address, unit number, postal code]", "［街道地址、单位号码、邮区编号］"),
      mapUrl: "",
      rows: items(
        { days: l("Monday – Friday", "星期一至星期五"), time: "[7am – 9:30pm]" },
        { days: l("Saturday – Sunday", "星期六至星期日"), time: "[8am – 1pm]" }
      ),
    }),
    contact(l("Book a trial or ask a question", "预约体验课或提问"), l("Tell us which class you would like to try. We reply within one working day.", "告诉我们您想尝试哪堂课。我们会在一个工作日内回复。")),
    legal(
      "Passes are personal and cannot be refunded. Cancel at least [12 hours] before a class. Please tell your instructor about any injury or health condition before class.",
      "课程配套仅限本人使用，恕不退款。请于开课前至少［12 小时］取消。如有任何伤患或健康状况，请在上课前告知导师。"
    ),
  ],
  chat: {
    enabled: true,
    greeting: l("Hi! Ask me about classes, passes or booking a trial.", "您好！可以问我课程、配套或预约体验课。"),
    notes: [
      note("Facilities / 设施", "[Showers, lockers, parking, nearest MRT or bus stop.]\n\n［淋浴间、储物柜、停车位、最近的地铁站或巴士站。］"),
      note("Pass rules / 配套规则", "Passes are personal. 10-class pack valid for [3 months]. Cancel [12 hours] ahead or the class is used up.\n\n配套仅限本人使用。10 堂课配套［3 个月］内有效。请提前［12 小时］取消，否则视为已上课。"),
    ],
  },
});

/* ---------------------------------------------------------------- home services */

const home = (name: string): SiteDoc => ({
  name: l(name, name),
  theme: { primary: "#c2410c", dark: false, font: "sans", radius: "sharp", hero: "solid" },
  whatsapp: "",
  whatsappMsg: l("Hi, I would like a quote. My area is: ", "您好，我想询价。我的地区是："),
  demo: false,
  blocks: [
    sec("hero", {
      eyebrow: l("Aircon · Plumbing · Cleaning · [Areas you serve]", "冷气 · 水管 · 清洁 · ［服务地区］"),
      title: l("Home repairs and servicing, done properly the first time", "居家维修与保养，一次做好"),
      subtitle: l(
        "Clear quotes before we start, on-time arrival and a tidy home when we leave. Send a photo of the problem and we will reply with a price.",
        "开工前报价清楚，准时到达，完工后收拾干净。发一张问题照片给我们，我们会回复报价。"
      ),
      cta: l("Get a quote", "获取报价"),
    }),
    sec("trust", {
      title: l("Why homeowners call us", "屋主选择我们的原因"),
      items: items(
        { name: l("[Your licence or registration]", "［您的执照或注册］"), detail: l("[Number]", "［编号］"), logo: "" },
        { name: l("Workmanship warranty", "施工保修"), detail: l("[Number of days] on repairs", "维修保修［天数］"), logo: "" },
        { name: l("Price agreed before work starts", "开工前确认价格"), detail: l("No surprise charges", "绝无额外收费"), logo: "" }
      ),
    }),
    sec("services", {
      title: l("Services and prices", "服务与价格"),
      intro: l("Starting prices (+) for a standard home; aircon prices are per unit. We confirm the final price before any work starts.", "以一般住宅为准的起价（+）；冷气服务按每台计。开工前会与您确认最终价格。"),
      items: items(
        { name: l("Aircon general servicing", "冷气常规保养"), desc: l("Filter and coil cleaning, drain flush and a check of each unit.", "清洗滤网和冷凝管、冲洗排水管，并检查每台冷气机。"), price: "S$[00]+" },
        { name: l("Aircon chemical wash", "冷气化学清洗"), desc: l("Deep clean for units that are noisy, leaking or not cold.", "适用于噪音大、漏水或不够冷的冷气机的深层清洗。"), price: "S$[00]+" },
        { name: l("Plumbing repairs", "水管维修"), desc: l("Leaking taps, choked sinks, toilet repairs and water heater installs.", "水龙头漏水、水槽堵塞、马桶维修及热水器安装。"), price: "S$[00]+" },
        { name: l("Home cleaning", "居家清洁"), desc: l("Regular or move-in / move-out cleaning, with our own supplies.", "定期清洁或搬入、搬出清洁，自备清洁用品。"), price: "S$[00]+" }
      ),
    }),
    sec("reviews", {
      title: l("What customers say", "顾客怎么说"),
      items: items(
        { quote: l("[Paste a real customer review, with their permission.]", "［在此粘贴真实的顾客评价，并先征得对方同意。］"), author: "[Customer name, area / 顾客姓名、地区]", rating: 5 },
        { quote: l("[Paste a real customer review, with their permission.]", "［在此粘贴真实的顾客评价，并先征得对方同意。］"), author: "[Customer name, area / 顾客姓名、地区]", rating: 5 }
      ),
    }),
    sec("faq", {
      title: l("Common questions", "常见问题"),
      items: items(
        { q: l("Which areas do you cover?", "你们服务哪些地区？"), a: l("[List the areas you cover, and any transport charge for areas further away.]", "［列出您服务的地区，以及较远地区的交通费。］") },
        { q: l("How soon can you come?", "最快什么时候能来？"), a: l("Usually within [2 working days]. For urgent leaks, WhatsApp us and we will try to come the same day.", "通常在［2 个工作日］内。如遇紧急漏水，请 WhatsApp 我们，我们会尽量当天上门。") },
        { q: l("Is there a charge if you only inspect?", "只检查不维修要收费吗？"), a: l("[Say whether you charge an inspection or transport fee, and whether it is waived if the customer goes ahead.]", "［说明是否收取检查费或交通费，以及确认施工后是否豁免。］") }
      ),
    }),
    sec("hours", {
      title: l("Hours and service area", "服务时间与地区"),
      address: l("[Areas you serve, for example: islandwide, or the east and north-east]", "［服务地区，例如：全岛，或东部和东北部］"),
      mapUrl: "",
      rows: items(
        { days: l("Monday – Saturday", "星期一至星期六"), time: "[9am – 6pm]" },
        { days: l("Sunday and public holidays", "星期日及公共假期"), time: "[By arrangement / 预约]" }
      ),
    }),
    sec("payment", {
      title: l("How to pay", "付款方式"),
      intro: l("Pay after the job is done and you are happy with it.", "完工并确认满意后再付款。"),
      payee: "[PayNow name / 收款名称]",
      paynow: "[UEN or mobile / UEN 或手机号码]",
      qr: "",
      methods: items({ name: l("Cash", "现金"), detail: l("To the technician on site", "现场交给技术人员") }),
      after: l("Send us the PayNow screenshot so we can issue your receipt.", "请把 PayNow 付款截图发给我们，以便开具收据。"),
    }),
    contact(l("Get a quote", "获取报价"), l("Tell us what needs fixing, your area and a time that suits you. A photo helps us quote faster.", "告诉我们需要处理的问题、您的地区和方便的时间。附上照片能让我们更快报价。")),
    legal(
      "Quotes are valid for [14 days]. Repairs carry a [number of days] workmanship warranty; parts follow the manufacturer's warranty.",
      "报价［14 天］内有效。维修享有［天数］施工保修；零件按制造商保修条款处理。"
    ),
  ],
  chat: {
    enabled: true,
    greeting: l("Hi! Tell me what needs fixing and your area, and I can tell you about our services and prices.", "您好！告诉我需要处理什么、您在哪个地区，我可以为您介绍服务和价格。"),
    notes: [
      note("Areas and transport / 服务地区与交通费", "[Areas covered. Transport or inspection charge, and when it is waived.]\n\n［服务地区。交通费或检查费，以及何时豁免。］"),
      note("Warranty / 保修", "[Workmanship warranty length for each service. What it does not cover.]\n\n［各项服务的施工保修期限，以及不保修的情况。］"),
    ],
  },
});

/* ---------------------------------------------------------------- clinic / wellness (no medical claims) */

const clinic = (name: string): SiteDoc => ({
  name: l(name, name),
  theme: { primary: "#0f766e", dark: false, font: "sans", radius: "soft", hero: "plain" },
  whatsapp: "",
  whatsappMsg: l("Hi, I would like to book an appointment.", "您好，我想预约。"),
  demo: false,
  blocks: [
    sec("hero", {
      eyebrow: l("[Type of practice] · [Your neighbourhood]", "［诊所类型］ · ［您的社区］"),
      title: l("Unhurried appointments, clear explanations", "从容的问诊，清楚的说明"),
      subtitle: l(
        "Book a time that suits you. We take time to listen, explain your options and answer your questions.",
        "预约您方便的时间。我们会花时间倾听，说明您的选择，并解答您的疑问。"
      ),
      cta: l("Book an appointment", "预约问诊"),
    }),
    sec("about", {
      title: l("About the practice", "关于我们"),
      body: l(
        "[Describe the practice: who you see, what kind of care you provide and the qualifications of your practitioners. State only facts you can show, and avoid promising results.]",
        "［介绍您的诊所：服务对象、提供的护理类型，以及从业人员的资格。只写可以证明的事实，避免承诺疗效。］"
      ),
    }),
    sec("services", {
      title: l("Appointments and fees", "问诊项目与收费"),
      intro: l("Fees are a guide. Your practitioner will explain any further costs before going ahead.", "收费仅供参考。如有其他费用，从业人员会在进行前向您说明。"),
      items: items(
        { name: l("First consultation", "首次问诊"), desc: l("A longer first visit to understand your history and needs. [Duration].", "较长的首次问诊，了解您的病史与需要。［时长］。"), price: "[S$00]" },
        { name: l("Follow-up appointment", "复诊"), desc: l("[Duration]. For returning patients.", "［时长］。适用于复诊患者。"), price: "[S$00]" },
        { name: l("[Another service]", "［其他服务］"), desc: l("[Describe it plainly, without promising an outcome.]", "［平实说明，不承诺效果。］"), price: "[S$00]" }
      ),
    }),
    sec("team", {
      title: l("Our practitioners", "我们的从业人员"),
      items: items(
        { name: "Name", role: l("[Title]", "［职称］"), bio: l("[Qualifications and registration, as listed with the relevant board.]", "［资格与注册资料，与相关管理机构登记的一致。］"), photo: "" },
        { name: "Name", role: l("[Title]", "［职称］"), bio: l("[Qualifications and registration, as listed with the relevant board.]", "［资格与注册资料，与相关管理机构登记的一致。］"), photo: "" }
      ),
    }),
    sec("hours", {
      title: l("Location and opening hours", "地址与营业时间"),
      address: l("[Street address, unit number, postal code]", "［街道地址、单位号码、邮区编号］"),
      mapUrl: "",
      rows: items(
        { days: l("Monday – Friday", "星期一至星期五"), time: "[9am – 6pm]" },
        { days: l("Saturday", "星期六"), time: "[9am – 1pm]" },
        { days: l("Sunday and public holidays", "星期日及公共假期"), time: "[Closed / 休息]" }
      ),
    }),
    sec("faq", {
      title: l("Common questions", "常见问题"),
      items: items(
        { q: l("Do I need a referral?", "需要转介信吗？"), a: l("[Say whether a referral is needed, and for which services.]", "［说明是否需要转介信，以及适用于哪些服务。］") },
        { q: l("What should I bring to my first visit?", "首次问诊需要带什么？"), a: l("Your identity card, any recent reports or letters, and a list of medicines you take.", "您的身份证、近期的报告或信件，以及您正在服用的药物清单。") },
        { q: l("Can I claim the fees?", "收费可以报销吗？"), a: l("[Say which insurance, Medisave or company schemes apply, if any.]", "［说明适用的保险、保健储蓄或公司福利计划（如有）。］") }
      ),
    }),
    contact(l("Book an appointment", "预约问诊"), l("Leave your name, contact and a few times that suit you. Please do not send medical details here. For emergencies, call 995 (Singapore) or 999 (Malaysia), or go to the nearest emergency department.", "请留下您的姓名、联系方式和方便的时间。请勿在此发送病情资料。如遇紧急情况，请拨打 995（新加坡）或 999（马来西亚），或前往最近的急诊部。")),
    legal(
      "Information on this site is general and is not medical advice. Please give [24 hours'] notice to cancel or change an appointment.",
      "本网站的资料仅供一般参考，并非医疗建议。取消或更改预约请提前［24 小时］通知。"
    ),
  ],
  chat: {
    enabled: true,
    greeting: l("Hi! I can help with appointments, fees and opening hours. I can't give medical advice.", "您好！我可以协助预约、收费和营业时间等问题，但无法提供医疗建议。"),
    notes: [
      note("No medical advice / 不提供医疗建议", "The assistant must not give medical advice, diagnose or suggest treatment. For symptoms, suggest booking an appointment. For emergencies, call 995 (Singapore) or 999 (Malaysia), or go to the nearest emergency department. [Add your after-hours number, if you have one.]\n\n助手不得提供医疗建议、诊断或建议治疗方法。如有症状，请建议预约问诊。如遇紧急情况，请拨打 995（新加坡）或 999（马来西亚），或前往最近的急诊部。［如有非营业时间联系电话，请在此补充。］"),
      note("Booking and payment / 预约与付款", "[How to book, how far ahead, cancellation notice, accepted payment and insurance.]\n\n［如何预约、需提前多久、取消通知期限、接受的付款方式与保险。］"),
    ],
  },
});

/* ---------------------------------------------------------------- freelancer / consultant (personal) */

const freelancer = (name: string): SiteDoc => ({
  name: l(name, name),
  kind: "personal",
  theme: { primary: "#334155", dark: false, font: "sans", radius: "sharp", hero: "wash" },
  whatsapp: "",
  demo: false,
  blocks: [
    sec("hero", {
      eyebrow: l("[Your field] · Freelance consultant", "［您的领域］ · 独立顾问"),
      title: l(`Hi, I'm ${name}. I help [who you help] with [what you do].`, `您好，我是 ${name}。我帮助［服务对象］解决［您做的事］。`),
      subtitle: l(
        "[One or two lines on the result clients get from working with you, in plain words.]",
        "［用一两句平实的话，说明客户与您合作后得到的成果。］"
      ),
      cta: l("Work with me", "与我合作"),
    }),
    sec("about", {
      title: l("About me", "关于我"),
      body: l(
        "[How you got into this work, what you are best at and how you like to work with clients. Three short paragraphs are plenty.]",
        "［您如何入行、最擅长什么，以及您喜欢怎样与客户合作。三段短文就足够。］"
      ),
    }),
    sec("services", {
      title: l("Ways to work with me", "合作方式"),
      intro: l("Fixed prices, so you know the cost before we start.", "价格固定，开始之前您就知道费用。"),
      items: items(
        { name: l("Discovery call", "初步沟通"), desc: l("A 30-minute call to understand what you need and whether I am the right fit.", "30 分钟通话，了解您的需要，以及我是否适合。"), price: "[Free / 免费]" },
        { name: l("[Main service]", "［主要服务］"), desc: l("[What is included and how long it takes.]", "［包含哪些内容，需时多久。］"), price: "S$[00]+" },
        { name: l("Monthly retainer", "月度顾问"), desc: l("Monthly fee. [Hours per month and what you can ask me for.]", "按月收费。［每月时数，以及可以请我处理的事项。］"), price: "[S$00]" }
      ),
    }),
    sec("skills", {
      title: l("What I do", "我的专长"),
      items: items({ name: l("[Skill]", "［技能］") }, { name: l("[Skill]", "［技能］") }, { name: l("[Skill]", "［技能］") }, { name: l("[Tool you use]", "［您使用的工具］") }),
    }),
    sec("projects", {
      title: l("Selected work", "精选案例"),
      items: items(
        { name: l("[Project or client type]", "［项目或客户类型］"), desc: l("[The problem, what you did and the result. Ask the client before naming them.]", "［问题、您的做法和成果。提及客户名称前请先征得同意。］"), url: "", image: "" },
        { name: l("[Project or client type]", "［项目或客户类型］"), desc: l("[The problem, what you did and the result. Ask the client before naming them.]", "［问题、您的做法和成果。提及客户名称前请先征得同意。］"), url: "", image: "" }
      ),
    }),
    sec("experience", {
      title: l("Experience", "经历"),
      items: items(
        { role: l("Freelance consultant", "独立顾问"), org: l("Self-employed", "自雇"), period: "[20XX] – [now / 至今]", desc: l("[Who you have worked with and what for.]", "［合作过的对象和项目。］") },
        { role: l("[Previous role]", "［过往职位］"), org: l("[Company]", "［公司］"), period: "[20XX] – [20XX]", desc: l("[One or two lines about what you did.]", "［用一两句话说明您做了什么。］") }
      ),
    }),
    sec("reviews", {
      title: l("Kind words", "客户评价"),
      items: items({ quote: l("[Paste a real client testimonial, with their permission.]", "［在此粘贴真实的客户评价，并先征得对方同意。］"), author: "[Client name, company / 客户姓名、公司]", rating: 5 }),
    }),
    sec("faq", {
      title: l("Questions people ask me", "常见问题"),
      items: items(
        { q: l("How soon can you start?", "最快什么时候可以开始？"), a: l("[Your usual lead time.]", "［您一般需要的准备时间。］") },
        { q: l("How do I pay?", "如何付款？"), a: l("[For example: half before I start and half on delivery, by PayNow or bank transfer.]", "［例如：开始前付一半，交付时付另一半，可用 PayNow 或银行转账。］") }
      ),
    }),
    sec("links", {
      title: l("Find me here", "在这里找到我"),
      items: items({ label: l("LinkedIn", "LinkedIn"), url: "" }, { label: l("Email me", "给我发电邮"), url: "" }),
    }),
    contact(l("Tell me about your project", "说说您的项目"), l("A few lines on what you need and your timeline is enough. I reply within two working days.", "简单说明您的需要和时间安排即可。我会在两个工作日内回复。")),
  ],
  chat: {
    enabled: true,
    greeting: l(`Hi! Ask me about ${name}'s services, availability or past work.`, `您好！关于 ${name} 的服务、档期或过往作品，尽管问我。`),
    notes: [
      note("Availability / 档期", "[How many projects at a time and the usual start date after the first call.]\n\n［同时接几个项目，以及首次沟通后一般何时可以开始。］"),
      note("What I don't do / 不提供的服务", "[Work you turn down or refer elsewhere, so the assistant can say so.]\n\n［您不接或会转介的工作，让助手可以如实说明。］"),
    ],
  },
});

/* ---------------------------------------------------------------- event / wedding vendor */

const wedding = (name: string): SiteDoc => ({
  name: l(name, name),
  theme: { primary: "#7e22ce", dark: false, font: "serif", radius: "sharp", hero: "plain" },
  whatsapp: "",
  whatsappMsg: l("Hi, I would like to check your availability. My date is: ", "您好，我想查询档期。我的日期是："),
  demo: false,
  blocks: [
    sec("hero", {
      eyebrow: l("Weddings and events · [Photography / flowers / your craft]", "婚礼与活动 · ［摄影／花艺／您的专长］"),
      title: l("For the day you will want to remember", "为您想永远记住的那一天"),
      subtitle: l(
        "Calm, unhurried work on the day and a clear plan before it. We take [a few] events a month so each one gets our full attention.",
        "当天从容细致，事前计划清楚。我们每月只接［少量］活动，让每一场都得到全心投入。"
      ),
      cta: l("Check my date", "查询档期"),
    }),
    sec("about", {
      title: l("How we work", "我们的工作方式"),
      body: l(
        "We meet before your event to understand the people, places and moments that matter to you, then plan the day around them.\n\n[Add a line about your style and how long you have been doing this.]",
        "活动之前，我们会先与您见面，了解对您重要的人、地点和时刻，再据此安排当天的流程。\n\n［加一句介绍您的风格和从业年资。］"
      ),
    }),
    sec("services", {
      title: l("Packages", "配套"),
      intro: l("Every package can be adjusted. Ask for a quote for your date.", "每个配套都可以调整。欢迎按您的日期询价。"),
      items: items(
        { name: l("Solemnisation", "注册仪式"), desc: l("[What is included, for example hours of coverage or number of arrangements.]", "［包含的内容，例如服务时数或花艺数量。］"), price: "S$[00]+" },
        { name: l("Wedding day", "婚礼全天"), desc: l("[What is included for a full day.]", "［全天配套包含的内容。］"), price: "S$[00]+" },
        { name: l("Events and parties", "活动与派对"), desc: l("Birthdays, launches and corporate events. [What is included.]", "生日、开幕和公司活动。［包含的内容。］"), price: "S$[00]+" }
      ),
    }),
    sec("trust", {
      title: l("Featured and trusted", "媒体推荐与信誉"),
      items: items(
        { name: l("[Where you were featured]", "［报道过您的媒体］"), detail: l("[Year]", "［年份］"), logo: "" },
        { name: l("[Venues you work with]", "［合作场地］"), detail: l("[Venue names, with permission]", "［场地名称，需征得同意］"), logo: "" }
      ),
    }),
    sec("reviews", {
      title: l("From our couples", "新人评价"),
      items: items(
        { quote: l("[Paste a real review from a couple or client, with their permission.]", "［在此粘贴新人或客户的真实评价，并先征得对方同意。］"), author: "[Names / 姓名]", rating: 5 },
        { quote: l("[Paste a real review from a couple or client, with their permission.]", "［在此粘贴新人或客户的真实评价，并先征得对方同意。］"), author: "[Names / 姓名]", rating: 5 }
      ),
    }),
    sec("faq", {
      title: l("Common questions", "常见问题"),
      items: items(
        { q: l("How far ahead should we book?", "应该提前多久预订？"), a: l("Popular dates fill [6 to 12 months] ahead. Send us your date and we will confirm availability.", "热门日期通常提前［6 至 12 个月］订满。请把日期发给我们，我们会确认档期。") },
        { q: l("How does the deposit work?", "订金怎么付？"), a: l("A [percentage] deposit secures your date. The balance is due [when].", "支付［百分比］订金即可锁定日期，余款于［何时］付清。") },
        { q: l("Do you travel outside [city]?", "可以到［城市］以外的地方服务吗？"), a: l("[Say whether you travel, and how travel costs are charged.]", "［说明是否接受外地活动，以及交通费如何计算。］") }
      ),
    }),
    sec("payment", {
      title: l("Deposit and payment", "订金与付款"),
      intro: l("Your date is held once the deposit is received.", "收到订金后，即为您保留日期。"),
      payee: "[PayNow name / 收款名称]",
      paynow: "[UEN or mobile / UEN 或手机号码]",
      qr: "",
      methods: items({ name: l("Bank transfer", "银行转账"), detail: l("Ask us for account details", "请向我们索取账户资料") }),
      after: l("Send us the payment screenshot and we will confirm your booking in writing.", "付款后请把截图发给我们，我们会以书面形式确认您的预订。"),
    }),
    contact(l("Check your date", "查询档期"), l("Tell us your date, venue and what you have in mind. We reply within two working days.", "告诉我们您的日期、场地和构想。我们会在两个工作日内回复。")),
    legal(
      "Deposits are non-refundable but can be moved to a new date once, subject to availability. [Add your cancellation and postponement terms.]",
      "订金恕不退还，但在档期允许下可改期一次。［请补充您的取消与延期条款。］"
    ),
  ],
  chat: {
    enabled: true,
    greeting: l("Hi! Ask me about packages, availability or how booking works.", "您好！可以问我配套、档期或预订流程。"),
    notes: [
      note("Availability / 档期", "The assistant cannot confirm dates. Ask for the date and venue and pass it on. [Dates already fully booked, if you want to share them.]\n\n助手无法确认档期，请记下日期和场地再转交给我们。［如愿意，可列出已订满的日期。］"),
      note("Deposit and delivery / 订金与交付", "[Deposit amount, balance due date, and when clients receive their photos or flowers are set up.]\n\n［订金金额、余款付清日期，以及何时交付照片或布置花艺。］"),
    ],
  },
});

/* ---------------------------------------------------------------- registry */

export type TemplateId = "cafe" | "tuition" | "salon" | "studio" | "home" | "clinic" | "freelancer" | "wedding";

export interface TemplateMeta {
  id: TemplateId;
  label: L;
  blurb: L;
  /** The template's look, for the picker's thumbnail. Kept in step with the doc's theme by tests. */
  theme: Required<Omit<Theme, "dark">>;
}

/** What the picker shows. Holds no content, so the client bundle stays small. */
export const TEMPLATE_META: TemplateMeta[] = [
  { id: "cafe", label: l("Café or bakery", "咖啡馆或烘焙坊"), blurb: l("Menu, opening hours and cake orders", "菜单、营业时间和蛋糕预订"), theme: { primary: "#92400e", font: "serif", radius: "soft", hero: "wash" } },
  { id: "tuition", label: l("Tuition centre", "补习中心"), blurb: l("Classes, fees, timetable and trial lessons", "课程、学费、时间表和试听课"), theme: { primary: "#1d4ed8", font: "rounded", radius: "soft", hero: "solid" } },
  { id: "salon", label: l("Hair and beauty salon", "美发美容沙龙"), blurb: l("Services, stylists and appointments", "服务项目、发型师和预约"), theme: { primary: "#be185d", font: "sans", radius: "round", hero: "plain" } },
  { id: "studio", label: l("Fitness or yoga studio", "健身或瑜伽工作室"), blurb: l("Timetable, passes and a trial class", "时间表、课程配套和体验课"), theme: { primary: "#15803d", font: "rounded", radius: "round", hero: "wash" } },
  { id: "home", label: l("Home services", "居家服务"), blurb: l("Aircon, plumbing or cleaning, with quotes", "冷气、水管或清洁，附报价"), theme: { primary: "#c2410c", font: "sans", radius: "sharp", hero: "solid" } },
  { id: "clinic", label: l("Clinic or wellness", "诊所或保健"), blurb: l("Appointments, fees and practitioners", "预约、收费和从业人员"), theme: { primary: "#0f766e", font: "sans", radius: "soft", hero: "plain" } },
  { id: "freelancer", label: l("Freelancer or consultant", "自由职业者或顾问"), blurb: l("Your services, past work and links", "您的服务、过往作品和链接"), theme: { primary: "#334155", font: "sans", radius: "sharp", hero: "wash" } },
  { id: "wedding", label: l("Wedding or event vendor", "婚礼或活动服务"), blurb: l("Packages, reviews and date enquiries", "配套、评价和档期查询"), theme: { primary: "#7e22ce", font: "serif", radius: "sharp", hero: "plain" } },
];

export const TEMPLATE_IDS: readonly TemplateId[] = TEMPLATE_META.map((t) => t.id);

export const isTemplateId = (v: unknown): v is TemplateId => typeof v === "string" && (TEMPLATE_IDS as readonly string[]).includes(v);

const MAKERS: Record<TemplateId, (name: string) => SiteDoc> = { cafe, tuition, salon, studio, home, clinic, freelancer, wedding };

/** A new site built from a template. Fresh ids on every call. */
export const templateDoc = (id: TemplateId, name: string): SiteDoc => MAKERS[id](name);
