export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { read } from "@/server/db";
import { actorOf, body, requireActor, route } from "@/server/http";
import { bootstrapOf } from "@/server/views";
import { upsertActivity } from "@/server/services";
import type { Activity } from "@/types";

/** ?kind=campaign|task&status=active|draft|ended */
export const GET = route((req) => {
  const q = new URL(req.url).searchParams;
  const list = bootstrapOf(read(), actorOf(req)).activities;
  return { items: list.filter((a) => (!q.get("kind") || a.kind === q.get("kind")) && (!q.get("status") || a.status === q.get("status"))) };
});

export const POST = route(async (req) => upsertActivity(requireActor(req, "merchant"), await body<Activity>(req), req.headers.get("x-client-id") ?? undefined));
