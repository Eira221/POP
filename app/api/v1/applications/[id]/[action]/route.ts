export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { ApiError, body, requireActor, route } from "@/server/http";
import { acceptApplication, inviteApplication, rejectApplication } from "@/server/services";

/** POST /applications/:id/accept | invite { time } | reject */
export const POST = route(async (req, { params }: { params: { id: string; action: string } }) => {
  const actor = requireActor(req, "merchant");
  const b = await body<{ time?: string; collabId?: string }>(req).catch(() => ({}) as { time?: string; collabId?: string });
  const origin = req.headers.get("x-client-id") ?? undefined;
  if (params.action === "accept") return acceptApplication(actor, params.id, b.collabId, origin);
  if (params.action === "invite") return inviteApplication(actor, params.id, b.time ?? "", b.collabId, origin);
  if (params.action === "reject") return rejectApplication(actor, params.id, origin);
  throw new ApiError(404, "NOT_FOUND", "Unknown action");
});
