export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { body, requireActor, route } from "@/server/http";
import { runCommand } from "@/server/services";
import type { CollabAction } from "@/lib/domain/machine";
import type { CollabStage } from "@/types";

/** One entry point for the order state machine (§4). Body: { action: CollabAction, expectedStage? } */
export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const b = await body<{ action: CollabAction; expectedStage?: CollabStage }>(req);
  return runCommand(requireActor(req), params.id, b.action, b.expectedStage, req.headers.get("x-client-id") ?? undefined);
});
