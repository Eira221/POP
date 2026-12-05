export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { read } from "@/server/db";
import { ApiError, actorOf, body, requireActor, route } from "@/server/http";
import { bootstrapOf } from "@/server/views";
import { upsertActivity } from "@/server/services";
import type { Activity } from "@/types";

type C = { params: { id: string } };

export const GET = route((req, { params }: C) => {
  const v = bootstrapOf(read(), actorOf(req));
  const activity = v.activities.find((a) => a.id === params.id);
  if (!activity) throw new ApiError(404, "NOT_FOUND", "No such activity");
  return { activity, collabs: v.collabs.filter((c) => c.activityId === params.id), applications: v.applications.filter((a) => a.activityId === params.id) };
});

export const PUT = route(async (req, { params }: C) => upsertActivity(requireActor(req, "merchant"), { ...(await body<Activity>(req)), id: params.id }, req.headers.get("x-client-id") ?? undefined));
