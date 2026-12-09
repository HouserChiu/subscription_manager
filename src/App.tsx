import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Lang, Messages, getMessages, loadLang, locale, saveLang } from "./i18n";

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
const HOME_URL = "/";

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

function formatMoney(amount: number, currency: Currency, lang: Lang) {
  return new Intl.NumberFormat(locale(lang), {
    style: "currency",
    currency,
    maximumFractionDigits: amount > 100 ? 0 : 2,
  }).format(amount);
}

function formatDay(date: Date, lang: Lang) {
  return new Intl.DateTimeFormat(locale(lang), { month: "short", day: "numeric" }).format(date);
}

function buildForecast(items: Subscription[], baseCurrency: Currency, rates: Rates) {
  const today = stripTime(new Date());
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() + index, 1);
    return {
      key: monthKey(date),
      date,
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

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

let errorMessages: Record<string, string> = {};

async function api<T>(path: string, init?: RequestInit, fallbackError = "Request failed"): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...init?.headers,
    },
  });

  const data = (await response.json().catch(() => ({}))) as T & { error?: string; code?: string };
  if (!response.ok) {
    throw new Error((data.code && errorMessages[data.code]) || data.error || fallbackError);
  }
  return data;
}

// Older rows stored the Chinese placeholder instead of an empty string.
function paymentLabel(value: string, t: Messages) {
  return !value || value === "未记录" ? t.notRecorded : value;
}

function urgency(days: number) {
  if (days <= 3) return "is-urgent";
  if (days <= 7) return "is-soon";
  return "";
}

function TopBar({
  t,
  lang,
  onLang,
  user,
  onLogout,
}: {
  t: Messages;
  lang: Lang;
  onLang: (lang: Lang) => void;
  user?: User | null;
  onLogout?: () => void;
}) {
  return (
    <header className="topbar">
      <div className="wrap topbar-inner">
        <a className="home-link" href={HOME_URL}>
          <span className="brand-mark" aria-hidden="true">ZH</span>
          <span className="home-text">{t.backHome}</span>
        </a>
        <span className="crumb" aria-hidden="true">/</span>
        <span className="app-name">{t.appName}</span>
        <div className="topbar-actions">
          <div className="lang-switch" role="group" aria-label="Language">
            {(["en", "zh"] as Lang[]).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={lang === value}
                onClick={() => onLang(value)}
              >
                {value === "en" ? "EN" : "中文"}
              </button>
            ))}
          </div>
          {user && onLogout && (
            <div className="user-menu">
              <span className="avatar" aria-hidden="true">{user.email.slice(0, 1).toUpperCase()}</span>
              <span className="user-email">{user.email}</span>
              <button className="btn btn-quiet" type="button" onClick={onLogout}>
                {t.signOut}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => loadLang());
  const t = getMessages(lang);
  errorMessages = t.errors;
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
  const formRef = useRef<HTMLElement>(null);

  useEffect(() => {
    void bootstrap();
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale(lang);
    document.title = `${t.appName} — aitrd.xyz`;
  }, [lang, t.appName]);

  function changeLang(next: Lang) {
    setLang(next);
    saveLang(next);
  }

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
  const dueSoonCount = upcoming.filter((item) => daysBetween(item.renewal, today) <= 30).length;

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
        t.authFailed,
      );
      setUser(result.user);
      setAuthPassword("");
      await loadDashboard();
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : t.authFailed);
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
      paymentMethod: draft.paymentMethod.trim(),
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
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setDraft(blankForm());
    setEditingId(null);
  }

  async function removeItem(id: string) {
    await api(`/api/subscriptions/${id}`, { method: "DELETE" });
    setSubscriptions((items) => items.filter((item) => item.id !== id));
    if (editingId === id) {
      cancelEdit();
    }
  }

  if (loading) {
    return (
      <>
        <TopBar t={t} lang={lang} onLang={changeLang} />
        <main className="wrap loading">
          <span className="spinner" aria-hidden="true" />
          <p>{t.loading}</p>
        </main>
      </>
    );
  }

  if (!user) {
    return (
      <>
        <TopBar t={t} lang={lang} onLang={changeLang} />
        <main className="wrap auth">
          <section className="auth-intro">
            <p className="eyebrow">{t.appName}</p>
            <h1>{t.authTitle}</h1>
            <p className="lede">{t.authLede}</p>
            <ul className="checklist">
              {t.authPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
          <form className="card auth-card" onSubmit={submitAuth}>
            <div className="segmented" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={authMode === "login"}
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                }}
              >
                {t.signIn}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === "register"}
                onClick={() => {
                  setAuthMode("register");
                  setAuthError("");
                }}
              >
                {t.createAccount}
              </button>
            </div>
            <label className="field">
              <span>{t.email}</span>
              <input
                type="email"
                autoComplete="email"
                value={authEmail}
                onChange={(event) => setAuthEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>
            <label className="field">
              <span>{t.password}</span>
              <input
                type="password"
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                value={authPassword}
                onChange={(event) => setAuthPassword(event.target.value)}
                placeholder={t.passwordHint}
                required
              />
            </label>
            {authError && <p className="error" role="alert">{authError}</p>}
            <button className="btn btn-primary btn-block" type="submit" disabled={saving}>
              {saving ? t.working : authMode === "login" ? t.signInCta : t.registerCta}
            </button>
            <button
              className="text-button"
              type="button"
              onClick={() => {
                setAuthMode(authMode === "login" ? "register" : "login");
                setAuthError("");
              }}
            >
              {authMode === "login" ? t.toRegister : t.toLogin}
            </button>
          </form>
        </main>
      </>
    );
  }

  return (
    <>
      <TopBar t={t} lang={lang} onLang={changeLang} user={user} onLogout={() => void logout()} />
      <main className="wrap dashboard">
        <section className="kpis">
          <article className="kpi kpi-hero">
            <span className="kpi-label">{t.monthlySpend}</span>
            <strong className="kpi-value">{formatMoney(monthlyTotal, baseCurrency, lang)}</strong>
            <small>{t.perYear(formatMoney(yearlyTotal, baseCurrency, lang))}</small>
          </article>
          <article className="kpi">
            <span className="kpi-label">{t.active}</span>
            <strong className="kpi-value">{subscriptions.length}</strong>
            <small>{t.monthlyCount(subscriptions.filter((item) => item.cycle === "monthly").length)}</small>
          </article>
          <article className="kpi">
            <span className="kpi-label">{t.nextRenewal}</span>
            <strong className="kpi-value">{upcoming[0] ? formatDay(upcoming[0].renewal, lang) : "—"}</strong>
            <small>{upcoming[0]?.name ?? t.none}</small>
          </article>
          <article className="kpi">
            <span className="kpi-label">{t.dueSoon}</span>
            <strong className="kpi-value">{dueSoonCount}</strong>
            <small>{t.dueSoonHint}</small>
          </article>
        </section>

        <div className="layout">
          <div className="main-col">
            <section className="card">
              <header className="card-head">
                <div>
                  <h2>{t.forecast}</h2>
                  <p className="muted">{t.forecastHint} · {baseCurrency}</p>
                </div>
              </header>
              <div className="chart" role="img" aria-label={t.forecast}>
                {forecast.map((month, index) => (
                  <div
                    className={`chart-col${index === 0 ? " is-current" : ""}`}
                    key={month.key}
                    title={`${t.monthLabel(month.date)} · ${formatMoney(month.total, baseCurrency, lang)}`}
                  >
                    <span className="chart-value">{formatMoney(month.total, baseCurrency, lang)}</span>
                    <div className="chart-track">
                      <div
                        className="chart-bar"
                        style={{ height: `${Math.max((month.total / maxForecast) * 100, 2)}%` }}
                      />
                    </div>
                    <small>{t.monthLabel(month.date)}</small>
                  </div>
                ))}
              </div>
            </section>

            <section className="card card-flush">
              <header className="card-head">
                <div>
                  <h2>{t.inventory}</h2>
                  <p className="muted">{subscriptions.length}</p>
                </div>
              </header>
              {upcoming.length === 0 ? (
                <p className="empty">{t.empty}</p>
              ) : (
                <div className="table" role="table">
                  <div className="tr th" role="row">
                    <span role="columnheader">{t.colName}</span>
                    <span role="columnheader">{t.colCost}</span>
                    <span role="columnheader">{t.colCycle}</span>
                    <span role="columnheader">{t.colPayment}</span>
                    <span role="columnheader">{t.colRenewal}</span>
                    <span role="columnheader" className="sr-only">{t.edit}</span>
                  </div>
                  {upcoming.map((item) => {
                    const days = daysBetween(item.renewal, today);
                    return (
                      <div className={`tr${editingId === item.id ? " is-editing" : ""}`} role="row" key={item.id}>
                        <span className="cell-name" role="cell">
                          <span className="logo" aria-hidden="true">{item.name.slice(0, 1).toUpperCase()}</span>
                          {item.name}
                        </span>
                        <span className="cell-cost" role="cell">
                          <b>{formatMoney(item.amount, item.currency, lang)}</b>
                          <em>
                            {formatMoney(monthlyEquivalent(item, baseCurrency, rates), baseCurrency, lang)}
                            {t.perMonth}
                          </em>
                        </span>
                        <span role="cell">
                          <span className={`badge ${item.cycle}`}>{item.cycle === "monthly" ? t.monthly : t.yearly}</span>
                        </span>
                        <span className="cell-muted" role="cell">{paymentLabel(item.paymentMethod, t)}</span>
                        <span className="cell-renewal" role="cell">
                          <span>{toISODate(item.renewal)}</span>
                          <span className={`pill ${urgency(days)}`}>{t.inDays(days)}</span>
                        </span>
                        <span className="cell-actions" role="cell">
                          <button className="btn btn-quiet btn-sm" type="button" onClick={() => editItem(item)}>
                            {t.edit}
                          </button>
                          <button className="btn btn-quiet btn-sm btn-danger" type="button" onClick={() => void removeItem(item.id)}>
                            {t.remove}
                          </button>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <aside className="side-col">
            <section className={`card form-card${editingId ? " is-editing" : ""}`} ref={formRef}>
              <header className="card-head">
                <h2>{editingId ? t.editTitle : t.addTitle}</h2>
                {editingId && (
                  <button className="btn btn-quiet btn-sm" type="button" onClick={cancelEdit}>
                    {t.cancel}
                  </button>
                )}
              </header>
              <form className="form-grid" onSubmit={handleSubmit}>
                <label className="field span-2">
                  <span>{t.name}</span>
                  <input
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    placeholder={t.namePlaceholder}
                    required
                  />
                </label>
                <label className="field">
                  <span>{t.amount}</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={draft.amount}
                    onChange={(event) => setDraft({ ...draft, amount: Number(event.target.value) })}
                    required
                  />
                </label>
                <label className="field">
                  <span>{t.currency}</span>
                  <select
                    value={draft.currency}
                    onChange={(event) => setDraft({ ...draft, currency: event.target.value as Currency })}
                  >
                    {currencies.map((currency) => (
                      <option key={currency} value={currency}>
                        {currency}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>{t.cycle}</span>
                  <select
                    value={draft.cycle}
                    onChange={(event) => setDraft({ ...draft, cycle: event.target.value as BillingCycle })}
                  >
                    <option value="monthly">{t.monthly}</option>
                    <option value="yearly">{t.yearly}</option>
                  </select>
                </label>
                <label className="field">
                  <span>{t.paidAt}</span>
                  <input
                    type="date"
                    value={draft.paidAt}
                    onChange={(event) => setDraft({ ...draft, paidAt: event.target.value })}
                    required
                  />
                </label>
                <label className="field span-2">
                  <span>{t.payment}</span>
                  <input
                    value={draft.paymentMethod}
                    onChange={(event) => setDraft({ ...draft, paymentMethod: event.target.value })}
                    placeholder={t.paymentPlaceholder}
                  />
                </label>
                <button className="btn btn-primary btn-block span-2" type="submit" disabled={saving}>
                  {saving ? t.saving : editingId ? t.save : t.add}
                </button>
              </form>
            </section>

            <section className="card">
              <header className="card-head">
                <h2>{t.upcoming}</h2>
              </header>
              {upcoming.length === 0 ? (
                <p className="empty">{t.none}</p>
              ) : (
                <ol className="renewals">
                  {upcoming.slice(0, 6).map((item) => {
                    const days = daysBetween(item.renewal, today);
                    return (
                      <li key={item.id}>
                        <span className={`renewal-dot ${urgency(days)}`} aria-hidden="true" />
                        <div>
                          <strong>{item.name}</strong>
                          <span className="muted">
                            {formatDay(item.renewal, lang)} · {t.inDays(days)}
                          </span>
                        </div>
                        <b>{formatMoney(convert(item.amount, item.currency, baseCurrency, rates), baseCurrency, lang)}</b>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            <section className="card">
              <header className="card-head">
                <h2>{t.settings}</h2>
              </header>
              <div className="settings">
                <label className="field">
                  <span>{t.displayCurrency}</span>
                  <div className="segmented">
                    {currencies.map((currency) => (
                      <button
                        key={currency}
                        type="button"
                        aria-selected={baseCurrency === currency}
                        onClick={() => void persistSettings({ baseCurrency: currency, rates })}
                      >
                        {currency}
                      </button>
                    ))}
                  </div>
                </label>
                <p className="muted small">{t.ratesHint}</p>
                <div className="rates">
                  {currencies.map((currency) => (
                    <label className="rate" key={currency}>
                      <span>1 {currency} =</span>
                      <input
                        type="number"
                        min="0.0001"
                        step="0.0001"
                        inputMode="decimal"
                        value={rates[currency]}
                        disabled={currency === "CNY"}
                        onChange={(event) => {
                          const nextRates = {
                            ...rates,
                            [currency]: Number(event.target.value) || rates[currency],
                          };
                          void persistSettings({ baseCurrency, rates: nextRates });
                        }}
                      />
                      <span className="muted">CNY</span>
                    </label>
                  ))}
                </div>
              </div>
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}
