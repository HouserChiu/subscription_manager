import { requireUser } from "../_lib/auth";
import { json } from "../_lib/http";
import { Env } from "../_lib/types";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await requireUser(request, env);
  return json({ user });
};
