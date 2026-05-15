import { Env, User } from "./types";
import { readCookie } from "./http";

const encoder = new TextEncoder();

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export function createId() {
  return crypto.randomUUID();
}

export function createToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToBase64(bytes).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function createSalt() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToBase64(bytes);
}

export async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return bytesToBase64(new Uint8Array(digest));
}

export async function hashPassword(password: string, salt = createSalt()) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: base64ToBytes(salt),
      iterations: 100_000,
    },
    key,
    256,
  );

  return {
    hash: bytesToBase64(new Uint8Array(bits)),
    salt,
  };
}

export async function verifyPassword(password: string, hash: string, salt: string) {
  const candidate = await hashPassword(password, salt);
  return candidate.hash === hash;
}

export async function createSession(db: D1Database, userId: string) {
  const token = createToken();
  const tokenHash = await sha256(token);
  const maxAge = 60 * 60 * 24 * 30;
  const expiresAt = new Date(Date.now() + maxAge * 1000).toISOString();

  await db
    .prepare("INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)")
    .bind(createId(), userId, tokenHash, expiresAt)
    .run();

  return { token, maxAge };
}

export async function requireUser(request: Request, env: Env): Promise<User | null> {
  const token = readCookie(request, "sb_session");
  if (!token) {
    return null;
  }

  const tokenHash = await sha256(token);
  const row = await env.DB.prepare(
    `SELECT users.id, users.email
     FROM sessions
     JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = ? AND sessions.expires_at > datetime('now')
     LIMIT 1`,
  )
    .bind(tokenHash)
    .first<User>();

  return row ?? null;
}
