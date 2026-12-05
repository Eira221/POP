export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { read } from "@/server/db";
import { requireActor, route } from "@/server/http";
import { bootstrapOf } from "@/server/views";
import { creators } from "@/lib/mock/creators";
import { sortOrders } from "@/lib/demo/orders";

/** Order rows (collab + creator + activity summary). ?stage=&activityId=&q= */
export const GET = route((req) => {
  const q = new URL(req.url).searchParams;
  const v = bootstrapOf(read(), requireActor(req));
  const text = q.get("q")?.toLowerCase();
  const rows = sortOrders(v.collabs)
    .filter((c) => (!q.get("stage") || c.stage === q.get("stage")) && (!q.get("activityId") || c.activityId === q.get("activityId")))
    .map((c) => {
      const creator = creators.find((x) => x.id === c.creatorId);
      const activity = v.activities.find((a) => a.id === c.activityId);
      return { ...c, creator: creator && { id: creator.id, handle: creator.handle, name: creator.name, avatar: creator.avatar }, activity: activity && { id: activity.id, kind: activity.kind, title: activity.title } };
    })
    .filter((r) => !text || [r.id, r.creator?.handle, r.creator?.name, JSON.stringify(r.activity?.title)].some((s) => s?.toLowerCase().includes(text)));
  return { items: rows, nextCursor: null };
});
