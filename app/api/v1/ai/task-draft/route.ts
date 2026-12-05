export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { ApiError, body, requireActor, route } from "@/server/http";
import { parseTask } from "@/server/ai/extract";
import type { TaskDraft } from "@/lib/demo/task-agent";

export const POST = route(async (req) => {
  requireActor(req, "merchant");
  const b = await body<{ message?: string; draft?: Partial<TaskDraft>; missing?: string[]; locale?: string }>(req);
  if (!b.message?.trim()) throw new ApiError(422, "TEXT_REQUIRED", "Say something first");
  return parseTask(b.message, b.draft ?? {}, b.missing ?? [], b.locale ?? "zh");
});
