export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { body, requireActor, route } from "@/server/http";
import { saveProfile } from "@/server/services";
import type { CreatorProfileEdits } from "@/types";

export const PATCH = route(async (req) => saveProfile(requireActor(req, "creator"), await body<CreatorProfileEdits>(req), req.headers.get("x-client-id") ?? undefined));
