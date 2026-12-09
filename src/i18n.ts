export type Lang = "en" | "zh";

const messages = {
  en: {
    appName: "Subscription Tracker",
    backHome: "aitrd.xyz",
    loading: "Loading your dashboard…",
    signOut: "Sign out",
    authTitle: "Every subscription, one number.",
    authLede:
      "Track what you pay across currencies, see renewals before they hit your card, and plan the next 12 months.",
    authPoints: [
      "Monthly spend converted to one currency",
      "Renewal timeline with days remaining",
      "12-month spending forecast",
      "Private per-user data on Cloudflare D1",
    ],
    signIn: "Sign in",
    createAccount: "Create account",
    email: "Email",
    password: "Password",
    passwordHint: "At least 8 characters",
    working: "Working…",
    signInCta: "Sign in",
    registerCta: "Create account",
    toRegister: "New here? Create an account",
    toLogin: "Already have an account? Sign in",
    authFailed: "Authentication failed.",
    requestFailed: "Request failed, please try again.",
    monthlySpend: "Monthly spend",
    perYear: (value: string) => `≈ ${value} per year`,
    active: "Active subscriptions",
    monthlyCount: (count: number) => `${count} billed monthly`,
    nextRenewal: "Next renewal",
    none: "No subscriptions yet",
    dueSoon: "Renewing in 30 days",
    dueSoonHint: "Upcoming automatic charges",
    forecast: "12-month forecast",
    forecastHint: "Charges expected per month",
    inventory: "Subscriptions",
    colName: "Name",
    colCost: "Cost",
    colCycle: "Cycle",
    colPayment: "Payment",
    colRenewal: "Next renewal",
    perMonth: "/mo",
    monthly: "Monthly",
    yearly: "Yearly",
    edit: "Edit",
    remove: "Delete",
    empty: "Add your first subscription to see your spending.",
    addTitle: "Add subscription",
    editTitle: "Edit subscription",
    cancel: "Cancel",
    name: "Name",
    namePlaceholder: "e.g. Netflix",
    amount: "Amount",
    currency: "Currency",
    cycle: "Billing cycle",
    paidAt: "Last paid on",
    payment: "Payment method",
    paymentPlaceholder: "Visa / PayPal / WeChat",
    notRecorded: "Not recorded",
    saving: "Saving…",
    save: "Save changes",
    add: "Add subscription",
    upcoming: "Upcoming renewals",
    inDays: (days: number) => (days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`),
    settings: "Currency",
    displayCurrency: "Show totals in",
    ratesHint: "Exchange rates, relative to CNY",
    monthLabel: (date: Date) => date.toLocaleDateString("en-US", { month: "short" }),
    errors: {
      missing_credentials: "Enter your email and password.",
      invalid_credentials: "Incorrect email or password.",
      invalid_registration: "Enter a valid email and a password of at least 8 characters.",
      email_taken: "This email is already registered — sign in instead.",
      register_failed: "Sign-up failed, please try again.",
      invalid_settings: "Those settings aren't valid.",
      invalid_subscription: "Some subscription details are missing.",
      subscription_not_found: "That subscription no longer exists.",
    } as Record<string, string>,
  },
  zh: {
    appName: "订阅管理",
    backHome: "aitrd.xyz",
    loading: "正在打开看板…",
    signOut: "退出",
    authTitle: "所有订阅，一个数字看清。",
    authLede: "跨币种记录每一笔订阅，在扣费前看到续费时间，提前规划未来 12 个月的支出。",
    authPoints: ["按统一币种计算月度支出", "续费时间线与剩余天数", "未来 12 个月支出预测", "数据按用户隔离，存储在 Cloudflare D1"],
    signIn: "登录",
    createAccount: "创建账户",
    email: "邮箱",
    password: "密码",
    passwordHint: "至少 8 位",
    working: "处理中…",
    signInCta: "登录",
    registerCta: "注册并进入",
    toRegister: "还没有账户？创建一个",
    toLogin: "已有账户？返回登录",
    authFailed: "认证失败。",
    requestFailed: "请求失败，请稍后再试。",
    monthlySpend: "本月等效支出",
    perYear: (value: string) => `按年约 ${value}`,
    active: "订阅数量",
    monthlyCount: (count: number) => `月付 ${count} 个`,
    nextRenewal: "最近续费",
    none: "暂无订阅",
    dueSoon: "30 天内到期",
    dueSoonHint: "需要留意的自动扣费",
    forecast: "未来 12 个月支出",
    forecastHint: "每月预计扣费金额",
    inventory: "订阅清单",
    colName: "名称",
    colCost: "费用",
    colCycle: "周期",
    colPayment: "付款方式",
    colRenewal: "下次续费",
    perMonth: "/月",
    monthly: "月付",
    yearly: "年付",
    edit: "编辑",
    remove: "删除",
    empty: "添加第一条订阅，开始统计支出。",
    addTitle: "新增订阅",
    editTitle: "编辑订阅",
    cancel: "取消",
    name: "名称",
    namePlaceholder: "例如 ChatGPT",
    amount: "金额",
    currency: "币种",
    cycle: "周期",
    paidAt: "最近付款日",
    payment: "付款方式",
    paymentPlaceholder: "微信 / Visa / PayPal",
    notRecorded: "未记录",
    saving: "保存中…",
    save: "保存修改",
    add: "添加订阅",
    upcoming: "续费时间线",
    inDays: (days: number) => (days === 0 ? "今天" : days === 1 ? "明天" : `还有 ${days} 天`),
    settings: "币种设置",
    displayCurrency: "总支出币种",
    ratesHint: "汇率（以人民币为基准）",
    monthLabel: (date: Date) => `${date.getMonth() + 1}月`,
    errors: {
      missing_credentials: "请输入邮箱和密码。",
      invalid_credentials: "邮箱或密码不正确。",
      invalid_registration: "请输入有效邮箱，密码至少 8 位。",
      email_taken: "这个邮箱已经注册，可以直接登录。",
      register_failed: "注册失败，请稍后再试。",
      invalid_settings: "设置格式不正确。",
      invalid_subscription: "订阅信息不完整。",
      subscription_not_found: "订阅不存在。",
    } as Record<string, string>,
  },
};

export type Messages = (typeof messages)["en"];

export function getMessages(lang: Lang): Messages {
  return messages[lang] as Messages;
}

export function locale(lang: Lang) {
  return lang === "zh" ? "zh-CN" : "en-US";
}

// Shares the "lang" key (localStorage + cookie) with the rest of aitrd.xyz.
export function loadLang(): Lang {
  try {
    const query = new URLSearchParams(window.location.search).get("lang");
    if (query === "en" || query === "zh") return query;
    return localStorage.getItem("lang") === "zh" ? "zh" : "en";
  } catch {
    return "en";
  }
}

export function saveLang(lang: Lang) {
  document.cookie = `lang=${lang}; path=/; max-age=31536000; samesite=lax`;
  try {
    localStorage.setItem("lang", lang);
  } catch {
    // Storage can be unavailable in private windows; the choice just won't persist.
  }
}
