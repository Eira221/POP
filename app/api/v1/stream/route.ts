export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { actorOf } from "@/server/http";
import { nextEventId, subscribe } from "@/server/events";

/** Server-sent events: "changes" (rows this caller may see) and "reset". Heartbeat every 25 s. */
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
      send("ready", { role: actor?.role ?? "public" });
      cleanup = () => {
        off();
        clearInterval(beat);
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
