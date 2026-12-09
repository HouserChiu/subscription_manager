import { createId, requireUser } from "../../_lib/auth";
import { json } from "../../_lib/http";
import { BillingCycle, Currency, Env, Subscription } from "../../_lib/types";

const currencies: Currency[] = ["CNY", "USD", "HKD"];
const cycles: BillingCycle[] = ["monthly", "yearly"];

type SubscriptionRow = {
  id: string;
  name: string;
  amount: number;
  currency: Currency;
  cycle: BillingCycle;
  paid_at: string;
  payment_method: string;
};

function rowToSubscription(row: SubscriptionRow): Subscription {
  return {
    id: row.id,
    name: row.name,
    amount: row.amount,
    currency: row.currency,
    cycle: row.cycle,
    paidAt: row.paid_at,
    paymentMethod: row.payment_method,
  };
}

function normalizeSubscription(body: Partial<Subscription>) {
  const name = body.name?.trim();
  const amount = Number(body.amount);
  const currency = body.currency;
  const cycle = body.cycle;
  const paidAt = body.paidAt;
  const paymentMethod = body.paymentMethod?.trim() ?? "";

  if (
    !name ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !currency ||
    !currencies.includes(currency) ||
    !cycle ||
    !cycles.includes(cycle) ||
    !paidAt ||
    !/^\d{4}-\d{2}-\d{2}$/.test(paidAt)
  ) {
    return null;
  }

  return { name, amount, currency, cycle, paidAt, paymentMethod };
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await requireUser(request, env);
  if (!user) {
    return json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await env.DB.prepare(
    `SELECT id, name, amount, currency, cycle, paid_at, payment_method
     FROM subscriptions
     WHERE user_id = ?
     ORDER BY created_at DESC`,
  )
    .bind(user.id)
    .all<SubscriptionRow>();

  return json({ subscriptions: rows.results.map(rowToSubscription) });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const user = await requireUser(request, env);
  if (!user) {
    return json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as Partial<Subscription>;
  const item = normalizeSubscription(body);
  if (!item) {
    return json({ error: "订阅信息不完整。", code: "invalid_subscription" }, { status: 400 });
  }

  const id = createId();
  await env.DB.prepare(
    `INSERT INTO subscriptions
      (id, user_id, name, amount, currency, cycle, paid_at, payment_method)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      user.id,
      item.name,
      item.amount,
      item.currency,
      item.cycle,
      item.paidAt,
      item.paymentMethod,
    )
    .run();

  return json({ subscription: { id, ...item } });
};
