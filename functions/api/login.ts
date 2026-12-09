import { createSession, verifyPassword } from "../_lib/auth";
import { json, sessionCookie } from "../_lib/http";
import { Env, User } from "../_lib/types";

type LoginBody = {
  email?: string;
  password?: string;
};

type UserRow = User & {
  password_hash: string;
  password_salt: string;
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = (await request.json().catch(() => ({}))) as LoginBody;
  const email = body.email?.trim().toLowerCase();
  const password = body.password ?? "";

  if (!email || !password) {
    return json({ error: "请输入邮箱和密码。", code: "missing_credentials" }, { status: 400 });
  }

  const user = await env.DB.prepare(
    "SELECT id, email, password_hash, password_salt FROM users WHERE email = ?",
  )
    .bind(email)
    .first<UserRow>();

  if (!user || !(await verifyPassword(password, user.password_hash, user.password_salt))) {
    return json({ error: "邮箱或密码不正确。", code: "invalid_credentials" }, { status: 401 });
  }

  const session = await createSession(env.DB, user.id);
  return json(
    { user: { id: user.id, email: user.email } },
    {
      headers: {
        "set-cookie": sessionCookie(session.token, session.maxAge),
      },
    },
  );
};
