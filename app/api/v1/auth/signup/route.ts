export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { mutate, read, DEMO_STORE_ID, type UserRow } from "@/server/db";
import { ApiError, DEMO_MODE, body, route } from "@/server/http";
import { hashPassword, signToken } from "@/server/auth";
import { sessionOf } from "@/server/account";
import { creatorIdByHandle } from "@/lib/domain/catalog";

export const POST = route(async (req) => {
  const b = await body<{ role?: string; email?: string; password?: string; name?: string; storeName?: string }>(req);
  const role = b.role === "creator" ? "creator" : b.role === "merchant" ? "merchant" : null;
  const email = b.email?.trim().toLowerCase();
  if (!role) throw new ApiError(422, "ROLE_REQUIRED", "Pick merchant or creator");
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new ApiError(422, "INVALID_EMAIL", "Enter a valid email");
  if (!b.password || b.password.length < 6) throw new ApiError(422, "PASSWORD_SHORT", "Password needs 6+ characters");
  if (!b.name?.trim()) throw new ApiError(422, "NAME_REQUIRED", "Name is required");
  if (!DEMO_MODE) throw new ApiError(501, "ONBOARDING_NOT_BUILT", "Store and creator onboarding are not built yet");
  const user = mutate((db) => {
    if (db.users.some((u) => u.email === email)) throw new ApiError(409, "EMAIL_TAKEN", "This email already has an account");
    // Demo mode: new accounts open the demo store / the demo creator, as the front end always did.
    const row: UserRow = {
      id: `u-${Date.now().toString(36)}`,
      email,
      passwordHash: hashPassword(b.password!),
      role,
      name: b.name!.trim(),
      locale: "zh",
      ...(role === "merchant" ? { storeId: DEMO_STORE_ID } : { creatorId: creatorIdByHandle("mia.tandian"), creatorHandle: "mia.tandian" }),
      createdAt: new Date().toISOString(),
    };
    db.users.push(row);
    return row;
  });
  const db = read();
  return { token: signToken({ sub: user.id, role: user.role }, process.env.POP_AUTH_SECRET || db.secret), session: { ...sessionOf(db, user), storeName: b.storeName || sessionOf(db, user).storeName } };
});
