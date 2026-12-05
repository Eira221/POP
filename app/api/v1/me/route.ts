export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { read } from "@/server/db";
import { requireActor, route } from "@/server/http";
import { sessionOf } from "@/server/account";

export const GET = route((req) => {
  const a = requireActor(req);
  return { session: sessionOf(read(), a.user) };
});
