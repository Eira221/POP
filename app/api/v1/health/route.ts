export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { route, today, DEMO_MODE } from "@/server/http";
import { aiConfig } from "@/server/ai/qwen";

export const GET = route(() => ({ ok: true, today: today(), demoMode: DEMO_MODE, ai: { enabled: aiConfig().enabled, model: aiConfig().model } }));
