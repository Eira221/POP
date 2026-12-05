export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { ApiError, body, requireActor } from "@/server/http";
import { runMatch, type MatchContext } from "@/server/ai/match";

/** Streams NDJSON: start → progress… → done. Each line is one MatchEvent. */
export async function POST(req: Request) {
  try {
    requireActor(req, "merchant");
  } catch (e) {
    const err = e as ApiError;
    return Response.json({ code: err.code, message: err.message }, { status: err.status ?? 401 });
  }
  const ctx = await body<MatchContext>(req).catch(() => null);
  if (!ctx?.filters) return Response.json({ code: "FILTERS_REQUIRED", message: "filters are required" }, { status: 422 });
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      try {
        for await (const ev of runMatch(ctx)) {
          if (req.signal.aborted) break;
          ctrl.enqueue(enc.encode(JSON.stringify(ev) + "\n"));
        }
      } catch (e) {
        ctrl.enqueue(enc.encode(JSON.stringify({ type: "error", message: String(e) }) + "\n"));
      }
      ctrl.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-cache, no-transform", "x-accel-buffering": "no" } });
}
