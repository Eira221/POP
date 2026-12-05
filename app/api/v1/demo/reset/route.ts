export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { requireActor, route } from "@/server/http";
import { resetDemo } from "@/server/services";

export const POST = route((req) => {
  requireActor(req);
  return resetDemo();
});
