import { readCookie } from "./http";
import { seedSubscriptions } from "./seed";
import { Env, User } from "./types";

// Sign-in is handled by the aitrd.xyz account service (aitrd-home Worker),
// which sets this cookie for the whole domain. Its database is bound here as
// ACCOUNTS; this app's own users table only links account_id to local data.
const SESSION_COOKIE = "aitrd_session";
const encoder = new TextEncoder();

export function createId() {
  return crypto.randomUUID();
}

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

type Account = { id: string; email: string };

async function findAccount(env: Env, token: string) {
  return env.ACCOUNTS.prepare(
    `SELECT accounts.id, accounts.email FROM sessions
     JOIN accounts ON accounts.id = sessions.account_id
     WHERE sessions.token_hash = ? AND sessions.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     LIMIT 1`,
  )
    .bind(await sha256Hex(token))
    .first<Account>();
}

// First visit from an account: create the local user with default settings
// and the example subscriptions. Never adopt an unlinked user with the same
// email — those were created before accounts existed.
async function createLocalUser(env: Env, account: Account) {
  const userId = createId();
  const taken = await env.DB.prepare("SELECT 1 FROM users WHERE email = ?").bind(account.email).first();
  const email = taken ? `${account.email}#${account.id.slice(0, 8)}` : account.email;

  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO users (id, email, password_hash, password_salt, account_id) VALUES (?, ?, '!', '', ?)",
    ).bind(userId, email, account.id),
    env.DB.prepare("INSERT INTO user_settings (user_id) VALUES (?)").bind(userId),
    ...seedSubscriptions.map((item) =>
      env.DB.prepare(
        `INSERT INTO subscriptions
          (id, user_id, name, amount, currency, cycle, paid_at, payment_method)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(createId(), userId, item.name, item.amount, item.currency, item.cycle, item.paidAt, item.paymentMethod),
    ),
  ]);
  return userId;
}

export async function requireUser(request: Request, env: Env): Promise<User | null> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;

  const account = await findAccount(env, token);
  if (!account) return null;

  const local = await env.DB.prepare("SELECT id FROM users WHERE account_id = ?")
    .bind(account.id)
    .first<{ id: string }>();
  const id = local?.id ?? (await createLocalUser(env, account));
  return { id, email: account.email };
}
