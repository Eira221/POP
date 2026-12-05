// What each caller may see (DESIGN-BACKEND.md §9). Every read and every pushed change goes through
// here, so ownership and field-level unlocking live in one place.
//  - merchant: everything under their store.
//  - creator: their own orders, applications and thread in full; public tasks; other creators'
//    orders on public tasks only as anonymous counters (so "spots left" is right).
//  - nobody signed in (/t/[id]): public tasks and the same anonymous counters.

import type { Activity, Application, CollabStage, Collaboration, CreatorProfileEdits, Message } from "@/types";
import type { CollabRow, DB, MessageRow, ReadRow } from "./db";
import type { Actor } from "./http";

export interface Changes {
  activities?: Activity[];
  collabs?: CollabRow[];
  applications?: Application[];
  messages?: MessageRow[];
  reads?: ReadRow[];
  profileEdits?: Record<string, CreatorProfileEdits>;
}

export interface ClientChanges {
  activities?: Activity[];
  collabs?: Collaboration[];
  applications?: Application[];
  messages?: Message[];
  reads?: { merchant: Record<string, string>; creator: Record<string, string> };
  profileEdits?: Record<string, CreatorProfileEdits>;
}

/** Brief fields a creator sees only once the order is confirmed (§9 字段级解锁). */
const UNLOCKED: CollabStage[] = ["awaiting_visit", "awaiting_draft", "in_review", "revising", "awaiting_publish", "awaiting_check", "done"];

const strip = ({ rowVersion: _r, ...c }: CollabRow): Collaboration & { rowVersion?: number } => ({ ...c, rowVersion: _r });

function anonCollab(c: CollabRow): Collaboration {
  return { id: c.id, activityId: c.activityId, creatorId: "hidden", source: c.source, stage: c.stage, due: "", updatedAt: "", fee: { type: "none" }, draftVersion: 0, history: [] };
}

function anonApplication(a: Application): Application {
  return { id: a.id, activityId: a.activityId, creatorId: "hidden", note: "", slot: "", status: a.status, termsVersion: a.termsVersion, createdAt: a.createdAt };
}

const isPublicTask = (a?: Activity) => !!a && a.kind === "task" && a.status !== "draft";

function storeOfActivity(db: DB, activityId: string) {
  return db.activities.find((a) => a.id === activityId)?.storeId;
}

function creatorActivity(db: DB, a: Activity, creatorId: string): Activity | null {
  const mine = db.collabs.find((c) => c.activityId === a.id && c.creatorId === creatorId);
  const applied = db.applications.some((x) => x.activityId === a.id && x.creatorId === creatorId);
  if (!mine && !applied && !isPublicTask(a)) return null;
  // Internal planning (filters, shortlist, personas) is the store's business.
  const { filters: _f, candidates: _c, personas: _p, insights: _i, keywords: _k, ...rest } = a;
  if (rest.brief && !(mine && UNLOCKED.includes(mine.stage))) rest.brief = { ...rest.brief, contact: "", privateFiles: "" };
  return rest;
}

function readsFor(rows: ReadRow[], filter: (r: ReadRow) => boolean) {
  const out = { merchant: {} as Record<string, string>, creator: {} as Record<string, string> };
  for (const r of rows) if (filter(r)) out[r.side][r.creatorId] = r.at;
  return out;
}

const plainMessage = ({ storeId: _s, ...m }: MessageRow): Message => m;

/** Filters a set of changes (or the whole database) down to what this caller may see. */
export function viewOf(db: DB, actor: Actor | null, ch: Changes): ClientChanges {
  const out: ClientChanges = {};
  const role = actor?.role;
  const storeId = actor?.storeId;
  const creatorId = actor?.creatorId;

  if (ch.activities) {
    out.activities =
      role === "merchant"
        ? ch.activities.filter((a) => a.storeId === storeId)
        : role === "creator" && creatorId
          ? ch.activities.map((a) => creatorActivity(db, a, creatorId)).filter((a): a is Activity => !!a)
          : ch.activities.filter(isPublicTask).map((a) => ({ ...a, brief: undefined }));
  }
  if (ch.collabs) {
    out.collabs = ch.collabs
      .map((c) => {
        if (role === "merchant") return storeOfActivity(db, c.activityId) === storeId ? strip(c) : null;
        if (role === "creator" && c.creatorId === creatorId) return strip(c);
        return isPublicTask(db.activities.find((a) => a.id === c.activityId)) ? anonCollab(c) : null;
      })
      .filter((c): c is Collaboration => !!c);
  }
  if (ch.applications) {
    out.applications = ch.applications
      .map((a) => {
        if (role === "merchant") return storeOfActivity(db, a.activityId) === storeId ? a : null;
        if (role === "creator" && a.creatorId === creatorId) return a;
        return anonApplication(a);
      })
      .filter((a): a is Application => !!a);
  }
  if (ch.messages && actor) {
    out.messages = ch.messages.filter((m) => (role === "merchant" ? m.storeId === storeId : m.creatorId === creatorId)).map(plainMessage);
  }
  if (ch.reads && actor) {
    out.reads = readsFor(ch.reads, (r) => (role === "merchant" ? r.storeId === storeId : r.creatorId === creatorId));
  }
  if (ch.profileEdits) {
    out.profileEdits = role === "creator" ? Object.fromEntries(Object.entries(ch.profileEdits).filter(([id]) => id === creatorId)) : ch.profileEdits;
  }
  return out;
}

export function isEmpty(c: ClientChanges) {
  return !Object.values(c).some((v) => (Array.isArray(v) ? v.length : v && Object.keys(v).length));
}

/** The whole state a caller may see: the store's first load. */
export function bootstrapOf(db: DB, actor: Actor | null) {
  const v = viewOf(db, actor, {
    activities: db.activities,
    collabs: db.collabs,
    applications: db.applications,
    messages: db.messages,
    reads: db.reads,
    profileEdits: db.profileEdits,
  });
  return {
    activities: v.activities ?? [],
    collabs: v.collabs ?? [],
    applications: v.applications ?? [],
    messages: v.messages ?? [],
    reads: v.reads ?? { merchant: {}, creator: {} },
    profileEdits: v.profileEdits ?? {},
  };
}
