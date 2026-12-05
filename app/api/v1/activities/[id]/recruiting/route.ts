export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { body, requireActor, route } from "@/server/http";
import { setRecruiting } from "@/server/services";

export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const { recruiting } = await body<{ recruiting: boolean }>(req);
  return setRecruiting(requireActor(req, "merchant"), params.id, recruiting, req.headers.get("x-client-id") ?? undefined);
});
