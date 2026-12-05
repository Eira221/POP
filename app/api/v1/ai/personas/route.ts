export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { ApiError, body, requireActor, route } from "@/server/http";
import { generatePersonas } from "@/server/ai/personas";
import { savePersonas } from "@/server/services";
import type { CampaignObjective, Insight, Persona, Text } from "@/types";

/**
 * brief → personas. Body: { insights, storeCategory, objective, activityId?, overwrite? }, or { activityId, personas } to save a confirmed set.
 * When activityId names a saved activity of this store, the result is written back to activities.personas,
 * but only if it has none yet or overwrite is true (the merchant confirmed the replacement).
 */
export const POST = route(async (req) => {
  const actor = requireActor(req, "merchant");
  const b = await body<{ insights?: Insight[]; storeCategory?: Text; objective?: CampaignObjective; activityId?: string; overwrite?: boolean; personas?: Persona[] }>(req);
  const origin = req.headers.get("x-client-id") ?? undefined;
  // The merchant confirmed replacing the personas: save the set they saw, without generating again.
  if (b.personas) {
    if (!b.activityId) throw new ApiError(422, "ACTIVITY_REQUIRED", "activityId is required to save personas");
    return { written: savePersonas(actor, b.activityId, b.personas.slice(0, 6), true, origin) };
  }
  const confirmed = (b.insights ?? []).filter((i) => i && i.id && i.group && i.text && !i.unconfirmed);
  if (!confirmed.length) throw new ApiError(422, "INSIGHTS_REQUIRED", "Confirm at least one insight first");
  const result = await generatePersonas({ insights: confirmed, storeCategory: b.storeCategory ?? { zh: "本地门店", en: "Local store" }, objective: b.objective ?? "new_product" });
  const written = b.activityId ? savePersonas(actor, b.activityId, result.personas, !!b.overwrite, origin) : false;
  return { ...result, written };
});
