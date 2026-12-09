import { createId, createSession, hashPassword } from "../_lib/auth";
import { json, sessionCookie } from "../_lib/http";
import { seedSubscriptions } from "../_lib/seed";
import { Env } from "../_lib/types";

type RegisterBody = {
  email?: string;
  password?: string;
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    const body = (await request.json().catch(() => ({}))) as RegisterBody;
    const email = body.email?.trim().toLowerCase();
    const password = body.password ?? "";

    if (!email || !email.includes("@") || password.length < 8) {
      return json({ error: "请输入有效邮箱，密码至少 8 位。", code: "invalid_registration" }, { status: 400 });
    }

    const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?")
      .bind(email)
      .first();
    if (existing) {
      return json({ error: "这个邮箱已经注册，可以直接登录。", code: "email_taken" }, { status: 409 });
    }

    const userId = createId();
    const passwordResult = await hashPassword(password);
    const statements = [
      env.DB.prepare(
        "INSERT INTO users (id, email, password_hash, password_salt) VALUES (?, ?, ?, ?)",
      ).bind(userId, email, passwordResult.hash, passwordResult.salt),
      env.DB.prepare("INSERT INTO user_settings (user_id) VALUES (?)").bind(userId),
      ...seedSubscriptions.map((item) =>
        env.DB.prepare(
          `INSERT INTO subscriptions
            (id, user_id, name, amount, currency, cycle, paid_at, payment_method)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(
          createId(),
          userId,
          item.name,
          item.amount,
          item.currency,
          item.cycle,
          item.paidAt,
          item.paymentMethod,
        ),
      ),
    ];

    await env.DB.batch(statements);

    const session = await createSession(env.DB, userId);
    return json(
      { user: { id: userId, email } },
      {
        headers: {
          "set-cookie": sessionCookie(session.token, session.maxAge),
        },
      },
    );
  } catch (error) {
    console.error(error);
    return json({ error: "注册失败，请稍后再试。", code: "register_failed" }, { status: 500 });
  }
};
