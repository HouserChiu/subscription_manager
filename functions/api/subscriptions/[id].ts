import { requireUser } from "../../_lib/auth";
import { json } from "../../_lib/http";
import { BillingCycle, Currency, Env, Subscription } from "../../_lib/types";

const currencies: Currency[] = ["CNY", "USD", "HKD"];
const cycles: BillingCycle[] = ["monthly", "yearly"];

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

export const onRequestPut: PagesFunction<Env> = async ({ request, env, params }) => {
  const user = await requireUser(request, env);
  if (!user) {
    return json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = String(params.id);
  const body = (await request.json().catch(() => ({}))) as Partial<Subscription>;
  const item = normalizeSubscription(body);
  if (!item) {
    return json({ error: "订阅信息不完整。", code: "invalid_subscription" }, { status: 400 });
  }

  const result = await env.DB.prepare(
    `UPDATE subscriptions
     SET name = ?, amount = ?, currency = ?, cycle = ?, paid_at = ?, payment_method = ?,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND user_id = ?`,
  )
    .bind(
      item.name,
      item.amount,
      item.currency,
      item.cycle,
      item.paidAt,
      item.paymentMethod,
      id,
      user.id,
    )
    .run();

  if (result.meta.changes === 0) {
    return json({ error: "订阅不存在。", code: "subscription_not_found" }, { status: 404 });
  }

  return json({ subscription: { id, ...item } });
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env, params }) => {
  const user = await requireUser(request, env);
  if (!user) {
    return json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = String(params.id);
  await env.DB.prepare("DELETE FROM subscriptions WHERE id = ? AND user_id = ?")
    .bind(id, user.id)
    .run();

  return json({ ok: true });
};
