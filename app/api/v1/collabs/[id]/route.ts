export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { read } from "@/server/db";
import { ApiError, requireActor, route } from "@/server/http";
import { bootstrapOf } from "@/server/views";

export const GET = route((req, { params }: { params: { id: string } }) => {
  const collab = bootstrapOf(read(), requireActor(req)).collabs.find((c) => c.id === params.id);
  if (!collab) throw new ApiError(404, "NOT_FOUND", "No such order");
  return { collab };
});
