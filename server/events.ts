// Live updates (§8). One in-process bus; each open /api/v1/stream connection subscribes with its
// actor, and every change is filtered through viewOf before it is sent, so nobody receives rows
// they could not read. Changes are published only after mutate() has saved them, so a failed
// request never pushes a "ghost" update. A multi-instance deployment swaps this for Redis pub/sub.

import { read } from "./db";
import type { Actor } from "./http";
import { isEmpty, viewOf, type Changes, type ClientChanges } from "./views";

type Listener = { actor: Actor | null; send: (event: string, data: unknown) => void };

const g = globalThis as unknown as { __popBus?: { listeners: Set<Listener>; seq: number } };
const bus = (g.__popBus ??= { listeners: new Set(), seq: 0 });

export function subscribe(l: Listener) {
  bus.listeners.add(l);
  return () => bus.listeners.delete(l);
}

export function nextEventId() {
  return ++bus.seq;
}

/** Pushes changes to everyone allowed to see them. `origin` is echoed so a tab can skip its own writes. */
export function publish(changes: Changes, origin?: string) {
  const db = read();
  for (const l of bus.listeners) {
    const view: ClientChanges = viewOf(db, l.actor, changes);
    if (!isEmpty(view)) l.send("changes", { ...view, origin });
  }
}

export function publishReset() {
  for (const l of bus.listeners) l.send("reset", {});
}
