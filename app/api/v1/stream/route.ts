export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { actorOf } from "@/server/http";
import { nextEventId, subscribe } from "@/server/events";

/** Server-sent events: "changes" (rows this caller may see) and "reset". Heartbeat every 25 s; each stream ends after 50 s and the browser reconnects. */
export function GET(req: Request) {
  const actor = actorOf(req);
  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(ctrl) {
      const send = (event: string, data: unknown) => {
        try {
          ctrl.enqueue(enc.encode(`id: ${nextEventId()}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          cleanup();
        }
      };
      const off = subscribe({ actor, send });
      const beat = setInterval(() => send("ping", {}), 25000);
      // Cloud Run does not tell us when a browser goes away, so a stream left behind would hold a
      // request slot until the request timeout. End every stream after 50 s instead: EventSource
      // reconnects on its own (after `retry` ms) and the fresh "ready" makes the page reload its data.
      const end = setTimeout(() => {
        cleanup();
        try {
          ctrl.close();
        } catch {}
      }, 50000);
      ctrl.enqueue(enc.encode("retry: 1000\n\n"));
      send("ready", { role: actor?.role ?? "public" });
      cleanup = () => {
        off();
        clearInterval(beat);
        clearTimeout(end);
      };
      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          ctrl.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", connection: "keep-alive", "x-accel-buffering": "no" } });
}
