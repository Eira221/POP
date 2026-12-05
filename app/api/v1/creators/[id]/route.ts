export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { ApiError, route } from "@/server/http";
import { read } from "@/server/db";
import { creators } from "@/lib/mock/creators";
import { getProfile } from "@/lib/mock/merchant";
import { withEdits } from "@/lib/domain/catalog";

export const GET = route((_req, { params }: { params: { id: string } }) => {
  const creator = creators.find((c) => c.id === params.id || c.handle === params.id);
  if (!creator) throw new ApiError(404, "NOT_FOUND", "No such creator");
  return { creator, profile: withEdits(getProfile(creator.id), read().profileEdits[creator.id]) };
});
