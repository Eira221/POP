export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { read } from "@/server/db";
import { ApiError, body, route } from "@/server/http";
import { signToken, verifyPassword } from "@/server/auth";
import { sessionOf } from "@/server/account";

export const POST = route(async (req) => {
  const { email, password } = await body<{ email?: string; password?: string }>(req);
  if (!email || !password) throw new ApiError(422, "CREDENTIALS_REQUIRED", "Email and password are required");
  const db = read();
  const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!user) throw new ApiError(401, "UNKNOWN_EMAIL", "No account with this email");
  if (!verifyPassword(password, user.passwordHash)) throw new ApiError(401, "WRONG_PASSWORD", "Wrong password");
  return { token: signToken({ sub: user.id, role: user.role }, process.env.POP_AUTH_SECRET || db.secret), session: sessionOf(db, user) };
});
