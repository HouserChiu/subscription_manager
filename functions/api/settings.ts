import { requireUser } from "../_lib/auth";
import { json } from "../_lib/http";
import { Currency, Env, Settings } from "../_lib/types";

const currencies: Currency[] = ["CNY", "USD", "HKD"];

type SettingsRow = {
  base_currency: Currency;
  cny_rate: number;
  usd_rate: number;
  hkd_rate: number;
};

function rowToSettings(row: SettingsRow): Settings {
  return {
    baseCurrency: row.base_currency,
    rates: {
      CNY: row.cny_rate,
      USD: row.usd_rate,
      HKD: row.hkd_rate,
    },
  };
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await requireUser(request, env);
  if (!user) {
    return json({ error: "Unauthorized" }, { status: 401 });
  }

  const row = await env.DB.prepare(
    "SELECT base_currency, cny_rate, usd_rate, hkd_rate FROM user_settings WHERE user_id = ?",
  )
    .bind(user.id)
    .first<SettingsRow>();

  return json(
    row
      ? rowToSettings(row)
      : { baseCurrency: "CNY", rates: { CNY: 1, USD: 7.25, HKD: 0.93 } },
  );
};

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const user = await requireUser(request, env);
  if (!user) {
    return json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as Partial<Settings>;
  const baseCurrency = body.baseCurrency;
  const rates = body.rates;

  if (
    !baseCurrency ||
    !currencies.includes(baseCurrency) ||
    !rates ||
    currencies.some((currency) => typeof rates[currency] !== "number" || rates[currency] <= 0)
  ) {
    return json({ error: "设置格式不正确。", code: "invalid_settings" }, { status: 400 });
  }

  await env.DB.prepare(
    `INSERT INTO user_settings (user_id, base_currency, cny_rate, usd_rate, hkd_rate)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       base_currency = excluded.base_currency,
       cny_rate = excluded.cny_rate,
       usd_rate = excluded.usd_rate,
       hkd_rate = excluded.hkd_rate`,
  )
    .bind(user.id, baseCurrency, rates.CNY, rates.USD, rates.HKD)
    .run();

  return json({ baseCurrency, rates });
};
