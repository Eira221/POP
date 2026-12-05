export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { body, requireActor, route } from "@/server/http";
import { markRead } from "@/server/services";

export const POST = route(async (req) => markRead(requireActor(req), await body(req), req.headers.get("x-client-id") ?? undefined));
