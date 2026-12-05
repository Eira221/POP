export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { ApiError, body, requireActor, route } from "@/server/http";
import { parseBrief } from "@/server/ai/extract";

export const POST = route(async (req) => {
  requireActor(req, "merchant");
  const { text } = await body<{ text?: string }>(req);
  if (!text?.trim()) throw new ApiError(422, "TEXT_REQUIRED", "Paste or type the brief first");
  return parseBrief(text);
});
