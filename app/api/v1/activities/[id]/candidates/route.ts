export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { body, requireActor, route } from "@/server/http";
import { addCandidate } from "@/server/services";

export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const { creatorId } = await body<{ creatorId: string }>(req);
  return addCandidate(requireActor(req, "merchant"), params.id, creatorId, req.headers.get("x-client-id") ?? undefined);
});
