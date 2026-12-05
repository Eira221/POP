export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { read } from "@/server/db";
import { body, requireActor, route } from "@/server/http";
import { bootstrapOf } from "@/server/views";
import { sendMessage } from "@/server/services";

/** GET: this side's messages (?creatorId= to narrow). POST { creatorId (merchant) | storeId (creator), text, id? } */
export const GET = route((req) => {
  const id = new URL(req.url).searchParams.get("creatorId");
  const v = bootstrapOf(read(), requireActor(req));
  return { items: v.messages.filter((m) => !id || m.creatorId === id), reads: v.reads };
});

export const POST = route(async (req) => sendMessage(requireActor(req), await body(req), req.headers.get("x-client-id") ?? undefined));
