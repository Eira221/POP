export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { route } from "@/server/http";
import { rankCreators, type CreatorSort } from "@/lib/mock/merchant";
import type { ContentGroup } from "@/types";

/** Ranked creators for one area: the same score and reason the workbench shows. */
export const GET = route((req) => {
  const q = new URL(req.url).searchParams;
  const area = q.get("area") || "bangsar";
  const group = (q.get("group") || "all") as ContentGroup | "all";
  const sort = (q.get("sort") || "recommended") as CreatorSort;
  const limit = Math.min(100, Number(q.get("limit")) || 20);
  const offset = Number(q.get("cursor")) || 0;
  const all = rankCreators(area, group, sort);
  const items = all.slice(offset, offset + limit).map(({ creator, profile, score, reason }) => ({ creator, profile, score: Math.round(score * 10) / 10, reason }));
  return { items, nextCursor: offset + limit < all.length ? String(offset + limit) : null };
});
