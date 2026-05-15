import { FormEvent, useEffect, useMemo, useState } from "react";

type Currency = "USD" | "CNY" | "HKD";
type BillingCycle = "monthly" | "yearly";

type Subscription = {
  id: string;
  name: string;
  amount: number;
  currency: Currency;
  cycle: BillingCycle;
  paidAt: string;
  paymentMethod: string;
};

type Rates = Record<Currency, number>;
type User = { id: string; email: string };
type Settings = { baseCurrency: Currency; rates: Rates };

const currencies: Currency[] = ["CNY", "USD", "HKD"];
const defaultRates: Rates = { CNY: 1, USD: 7.25, HKD: 0.93 };
const defaultSettings: Settings = { baseCurrency: "CNY", rates: defaultRates };

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  month: "short",
  day: "numeric",
});

function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

function daysBetween(start: Date, end: Date) {
  const day = 24 * 60 * 60 * 1000;
  return Math.ceil((start.getTime() - end.getTime()) / day);
}

function toISODate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function cycleMonths(cycle: BillingCycle) {
  return cycle === "monthly" ? 1 : 12;
}

function stripTime(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function nextRenewal(item: Subscription, today = new Date()) {
  let renewal = new Date(`${item.paidAt}T00:00:00`);
  while (renewal < stripTime(today)) {
    renewal = addMonths(renewal, cycleMonths(item.cycle));
  }
  return renewal;
}

function convert(amount: number, from: Currency, to: Currency, rates: Rates) {
  return (amount * rates[from]) / rates[to];
}

function monthlyEquivalent(item: Subscription, baseCurrency: Currency, rates: Rates) {
  const normalized = convert(item.amount, item.currency, baseCurrency, rates);
  return item.cycle === "monthly" ? normalized : normalized / 12;
}

function formatMoney(amount: number, currency: Currency) {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency,
    maximumFractionDigits: amount > 100 ? 0 : 2,
  }).format(amount);
}

function buildForecast(items: Subscription[], baseCurrency: Currency, rates: Rates) {
  const today = stripTime(new Date());
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() + index, 1);
    return {
      key: monthKey(date),
      label: `${date.getMonth() + 1}月`,
      total: 0,
    };
  });

  for (const item of items) {
    let renewal = nextRenewal(item, today);
    while (monthKey(renewal) <= months[months.length - 1].key) {
      const target = months.find((month) => month.key === monthKey(renewal));
      if (target) {
        target.total += convert(item.amount, item.currency, baseCurrency, rates);
      }
      renewal = addMonths(renewal, cycleMonths(item.cycle));
    }
  }

  return months;
}

function blankForm(): Subscription {
  return {
    id: crypto.randomUUID(),
    name: "",
    amount: 0,
    currency: "CNY",
    cycle: "monthly",
    paidAt: toISODate(new Date()),
    paymentMethod: "",
  };
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...init?.headers,
    },
  });

  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error ?? "请求失败，请稍后再试。");
  }
  return data;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [baseCurrency, setBaseCurrency] = useState<Currency>(defaultSettings.baseCurrency);
  const [rates, setRates] = useState<Rates>(defaultSettings.rates);
  const [draft, setDraft] = useState<Subscription>(() => blankForm());
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    void bootstrap();
  }, []);

  async function bootstrap() {
    setLoading(true);
    try {
      const me = await api<{ user: User | null }>("/api/me");
      setUser(me.user);
      if (me.user) {
        await loadDashboard();
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadDashboard() {
    const [subscriptionData, settings] = await Promise.all([
      api<{ subscriptions: Subscription[] }>("/api/subscriptions"),
      api<Settings>("/api/settings"),
    ]);
    setSubscriptions(subscriptionData.subscriptions);
    setBaseCurrency(settings.baseCurrency);
    setRates(settings.rates);
  }

  const today = stripTime(new Date());
  const monthlyTotal = useMemo(
    () =>
      subscriptions.reduce(
        (sum, item) => sum + monthlyEquivalent(item, baseCurrency, rates),
        0,
      ),
    [baseCurrency, rates, subscriptions],
  );

  const yearlyTotal = monthlyTotal * 12;
  const forecast = useMemo(
    () => buildForecast(subscriptions, baseCurrency, rates),
    [baseCurrency, rates, subscriptions],
  );
  const upcoming = useMemo(
    () =>
      [...subscriptions]
        .map((item) => ({
          ...item,
          renewal: nextRenewal(item, today),
        }))
        .sort((a, b) => a.renewal.getTime() - b.renewal.getTime()),
    [subscriptions, today],
  );
  const maxForecast = Math.max(...forecast.map((item) => item.total), 1);

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    setSaving(true);
    try {
      const result = await api<{ user: User }>(
        authMode === "login" ? "/api/login" : "/api/register",
        {
          method: "POST",
          body: JSON.stringify({ email: authEmail, password: authPassword }),
        },
      );
      setUser(result.user);
      setAuthPassword("");
      await loadDashboard();
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "认证失败。");
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    await api("/api/logout", { method: "POST" });
    setUser(null);
    setSubscriptions([]);
    setDraft(blankForm());
    setEditingId(null);
  }

  async function persistSettings(nextSettings: Settings) {
    setBaseCurrency(nextSettings.baseCurrency);
    setRates(nextSettings.rates);
    await api<Settings>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(nextSettings),
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedDraft = {
      ...draft,
      name: draft.name.trim(),
      paymentMethod: draft.paymentMethod.trim() || "未记录",
      amount: Number(draft.amount),
    };

    if (!normalizedDraft.name || normalizedDraft.amount <= 0) {
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const result = await api<{ subscription: Subscription }>(
          `/api/subscriptions/${editingId}`,
          {
            method: "PUT",
            body: JSON.stringify(normalizedDraft),
          },
        );
        setSubscriptions((items) =>
          items.map((item) => (item.id === editingId ? result.subscription : item)),
        );
      } else {
        const result = await api<{ subscription: Subscription }>("/api/subscriptions", {
          method: "POST",
          body: JSON.stringify(normalizedDraft),
        });
        setSubscriptions((items) => [result.subscription, ...items]);
      }

      setDraft(blankForm());
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  }

  function editItem(item: Subscription) {
    const { id, name, amount, currency, cycle, paidAt, paymentMethod } = item;
    setDraft({ id, name, amount, currency, cycle, paidAt, paymentMethod });
    setEditingId(item.id);
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  }

  async function removeItem(id: string) {
    await api(`/api/subscriptions/${id}`, { method: "DELETE" });
    setSubscriptions((items) => items.filter((item) => item.id !== id));
    if (editingId === id) {
      setDraft(blankForm());
      setEditingId(null);
    }
  }

  if (loading) {
    return (
      <main className="shell">
        <section className="panel auth-panel">
          <p className="eyebrow">Loading cockpit</p>
          <h1>正在打开看板</h1>
        </section>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="shell auth-shell">
        <section className="panel auth-panel">
          <div>
            <p className="eyebrow">Subscription cockpit</p>
            <h1>月度支出看板</h1>
          </div>
          <form className="auth-form" onSubmit={submitAuth}>
            <h2>{authMode === "login" ? "登录" : "创建账户"}</h2>
            <label>
              邮箱
              <input
                type="email"
                value={authEmail}
                onChange={(event) => setAuthEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>
            <label>
              密码
              <input
                type="password"
                value={authPassword}
                onChange={(event) => setAuthPassword(event.target.value)}
                placeholder="至少 8 位"
                required
              />
            </label>
            {authError && <p className="error">{authError}</p>}
            <button type="submit" disabled={saving}>
              {saving ? "处理中..." : authMode === "login" ? "登录" : "注册并进入"}
            </button>
            <button
              className="text-button"
              type="button"
              onClick={() => {
                setAuthMode(authMode === "login" ? "register" : "login");
                setAuthError("");
              }}
            >
              {authMode === "login" ? "还没有账户？创建一个" : "已有账户？返回登录"}
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="shell">
      <section className="hero panel">
        <div>
          <p className="eyebrow">Subscription cockpit</p>
          <h1>月度支出看板</h1>
        </div>
        <div className="hero-card">
          <div className="user-strip">
            <span>{user.email}</span>
            <button className="logout" type="button" onClick={logout}>
              退出
            </button>
          </div>
          <span>本月等效支出</span>
          <strong>{formatMoney(monthlyTotal, baseCurrency)}</strong>
          <small>按年约 {formatMoney(yearlyTotal, baseCurrency)}</small>
        </div>
      </section>

      <section className="toolbar panel">
        <label>
          总支出币种
          <select
            value={baseCurrency}
            onChange={(event) =>
              void persistSettings({
                baseCurrency: event.target.value as Currency,
                rates,
              })
            }
          >
            {currencies.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </select>
        </label>
        <div className="rates">
          {currencies.map((currency) => (
            <label key={currency}>
              1 {currency} = ¥
              <input
                type="number"
                min="0.0001"
                step="0.0001"
                value={rates[currency]}
                onChange={(event) => {
                  const nextRates = {
                    ...rates,
                    [currency]: Number(event.target.value) || rates[currency],
                  };
                  void persistSettings({ baseCurrency, rates: nextRates });
                }}
              />
            </label>
          ))}
        </div>
      </section>

      <section className="metrics">
        <article className="metric panel">
          <span>订阅数量</span>
          <strong>{subscriptions.length}</strong>
          <small>月付 {subscriptions.filter((item) => item.cycle === "monthly").length} 个</small>
        </article>
        <article className="metric panel">
          <span>最近续费</span>
          <strong>{upcoming[0] ? dateFormatter.format(upcoming[0].renewal) : "-"}</strong>
          <small>{upcoming[0]?.name ?? "暂无订阅"}</small>
        </article>
        <article className="metric panel">
          <span>30 天内到期</span>
          <strong>
            {upcoming.filter((item) => daysBetween(item.renewal, today) <= 30).length}
          </strong>
          <small>需要留意的自动扣费</small>
        </article>
      </section>

      <section className="grid">
        <article className="panel chart-panel">
          <div className="section-title">
            <div>
              <p className="eyebrow">12-month forecast</p>
              <h2>未来支出走势图</h2>
            </div>
          </div>
          <div className="bars">
            {forecast.map((month) => (
              <div className="bar-wrap" key={month.key}>
                <span>{formatMoney(month.total, baseCurrency)}</span>
                <div
                  className="bar"
                  style={{ height: `${Math.max((month.total / maxForecast) * 100, 4)}%` }}
                />
                <small>{month.label}</small>
              </div>
            ))}
          </div>
        </article>

        <article className="panel timeline-panel">
          <div className="section-title">
            <div>
              <p className="eyebrow">Renewal timeline</p>
              <h2>续费时间线</h2>
            </div>
          </div>
          <div className="timeline">
            {upcoming.map((item) => {
              const daysLeft = daysBetween(item.renewal, today);
              return (
                <div className="timeline-item" key={item.id}>
                  <div className="dot" />
                  <div>
                    <strong>{item.name}</strong>
                    <span>
                      {dateFormatter.format(item.renewal)}，还有 {daysLeft} 天
                    </span>
                  </div>
                  <b>
                    {formatMoney(
                      convert(item.amount, item.currency, baseCurrency, rates),
                      baseCurrency,
                    )}
                  </b>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      <section className="panel table-panel">
        <div className="section-title">
          <div>
            <p className="eyebrow">Inventory</p>
            <h2>订阅清单</h2>
          </div>
        </div>
        <div className="table">
          <div className="row head">
            <span>名称</span>
            <span>费用</span>
            <span>周期</span>
            <span>付款方式</span>
            <span>下次续费</span>
            <span>操作</span>
          </div>
          {upcoming.map((item) => (
            <div className="row" key={item.id}>
              <span className="name">{item.name}</span>
              <span>
                {formatMoney(item.amount, item.currency)}
                <em>{formatMoney(monthlyEquivalent(item, baseCurrency, rates), baseCurrency)}/月</em>
              </span>
              <span>{item.cycle === "monthly" ? "月付" : "年付"}</span>
              <span>{item.paymentMethod}</span>
              <span>{toISODate(item.renewal)}</span>
              <span className="actions">
                <button type="button" onClick={() => editItem(item)}>
                  编辑
                </button>
                <button type="button" onClick={() => void removeItem(item.id)}>
                  删除
                </button>
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="panel form-panel">
        <div className="section-title">
          <div>
            <p className="eyebrow">Control room</p>
            <h2>{editingId ? "编辑订阅" : "新增订阅"}</h2>
          </div>
          {editingId && (
            <button
              className="ghost"
              type="button"
              onClick={() => {
                setDraft(blankForm());
                setEditingId(null);
              }}
            >
              取消编辑
            </button>
          )}
        </div>
        <form onSubmit={handleSubmit}>
          <label>
            名称
            <input
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              placeholder="例如 ChatGPT"
              required
            />
          </label>
          <label>
            金额
            <input
              type="number"
              min="0"
              step="0.01"
              value={draft.amount}
              onChange={(event) => setDraft({ ...draft, amount: Number(event.target.value) })}
              required
            />
          </label>
          <label>
            币种
            <select
              value={draft.currency}
              onChange={(event) =>
                setDraft({ ...draft, currency: event.target.value as Currency })
              }
            >
              {currencies.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}
            </select>
          </label>
          <label>
            周期
            <select
              value={draft.cycle}
              onChange={(event) =>
                setDraft({ ...draft, cycle: event.target.value as BillingCycle })
              }
            >
              <option value="monthly">月付</option>
              <option value="yearly">年付</option>
            </select>
          </label>
          <label>
            最近付款日
            <input
              type="date"
              value={draft.paidAt}
              onChange={(event) => setDraft({ ...draft, paidAt: event.target.value })}
              required
            />
          </label>
          <label>
            付款方式
            <input
              value={draft.paymentMethod}
              onChange={(event) =>
                setDraft({ ...draft, paymentMethod: event.target.value })
              }
              placeholder="Wechat / Visa / Bitget"
            />
          </label>
          <button type="submit" disabled={saving}>
            {saving ? "保存中..." : editingId ? "保存修改" : "添加订阅"}
          </button>
        </form>
      </section>
    </main>
  );
}
