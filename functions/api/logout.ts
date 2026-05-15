import { sha256 } from "../_lib/auth";
import { clearSessionCookie, json, readCookie } from "../_lib/http";
import { Env } from "../_lib/types";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const token = readCookie(request, "sb_session");
  if (token) {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?")
      .bind(await sha256(token))
      .run();
  }

  return json(
    { ok: true },
    {
      headers: {
        "set-cookie": clearSessionCookie,
      },
    },
  );
};
