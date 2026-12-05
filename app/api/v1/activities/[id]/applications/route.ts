export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { body, requireActor, route } from "@/server/http";
import { creatorApply, simulateApplication } from "@/server/services";

/** A creator applies to a public task. `{ simulate: true }` from the merchant adds a demo applicant. */
export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const b = await body<{ note?: string; slot?: string; id?: string; simulate?: boolean }>(req);
  const origin = req.headers.get("x-client-id") ?? undefined;
  if (b.simulate) return simulateApplication(requireActor(req, "merchant"), params.id, b.id, origin);
  return creatorApply(requireActor(req, "creator"), params.id, b.note ?? "", b.slot ?? "", b.id, origin);
});
