export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { read } from "@/server/db";
import { ApiError, actorOf, route, today } from "@/server/http";
import { bootstrapOf } from "@/server/views";
import { aiConfig } from "@/server/ai/qwen";

/** Everything the signed-in side may see, in the shape of the front-end store. Public (no token) for /t/[id]. */
export const GET = route((req) => {
  const actor = actorOf(req);
  // A token that no longer works must not quietly fall back to the public view.
  if (!actor && req.headers.get("authorization")) throw new ApiError(401, "UNAUTHENTICATED", "Sign in again");
  return { ...bootstrapOf(read(), actor), today: today(), ai: { enabled: aiConfig().enabled } };
});
