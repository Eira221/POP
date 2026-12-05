export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { route } from "@/server/http";
import { areas } from "@/lib/mock/merchant";

export const GET = route(() => areas);
