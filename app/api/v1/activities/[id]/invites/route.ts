export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { body, requireActor, route } from "@/server/http";
import { sendInvites } from "@/server/services";
import type { Reward } from "@/types";

export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const b = await body<{ creatorIds: string[]; fee: Reward; visitSlot?: string; ids?: Record<string, string> }>(req);
  return sendInvites(requireActor(req, "merchant"), params.id, b.creatorIds, b.fee, b.visitSlot, b.ids, req.headers.get("x-client-id") ?? undefined);
});
