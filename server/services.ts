// Business operations. Each one validates, changes the database inside one mutate() call, then
// publishes what changed. Route handlers stay thin and only translate HTTP to these calls.

import crypto from "node:crypto";
import type { Activity, Application, CollabStage, CreatorProfileEdits, Persona, Reward } from "@/types";
import { APPLICANT_POOL, getProfile } from "@/lib/mock/merchant";
import { creators } from "@/lib/mock/creators";
import { RULES, applyAction, dueFor, remainingSlots, type CollabAction } from "@/lib/domain/machine";
import { withEdits } from "@/lib/domain/catalog";
import { mutate, read, resetToSeed, type CollabRow, type DB, type MessageRow, type ReadRow } from "./db";
import { ApiError, DEMO_MODE, today, type Actor } from "./http";
import { publish, publishReset } from "./events";
import type { Changes } from "./views";

const ID = /^(co|ap|m|act)-[A-Za-z0-9_-]{2,40}$/;

/** Clients may propose ids (so optimistic updates and the server agree); otherwise the server makes one. */
function newId(prefix: string, proposed: unknown, taken: (id: string) => boolean) {
  if (typeof proposed === "string" && ID.test(proposed) && proposed.startsWith(`${prefix}-`) && !taken(proposed)) return proposed;
  let id: string;
  do id = `${prefix}-${crypto.randomBytes(4).toString("hex").slice(0, 6)}`;
  while (taken(id));
  return id;
}

const creatorExists = (id: string) => creators.some((c) => c.id === id);

function ownActivity(db: DB, actor: Actor, id: string) {
  const a = db.activities.find((x) => x.id === id);
  if (!a || a.storeId !== actor.storeId) throw new ApiError(404, "NOT_FOUND", "No such activity");
  return a;
}

/** Publishes the change to every open stream (the caller's own tabs included) and returns the result. */
function done<T>(result: T, changes: Changes, origin?: string) {
  publish(changes, origin);
  return result;
}

// ───────────── Activities ─────────────

const TERM_KEYS = ["experience", "reward", "slots", "visitTimes", "usageLimit", "platform", "format", "count", "mustInclude", "applyDeadline", "draftDue", "publishDue", "publicAddress"] as const;

export function upsertActivity(actor: Actor, input: Activity, origin?: string) {
  if (!input || typeof input !== "object" || !input.title || !["campaign", "task"].includes(input.kind)) throw new ApiError(422, "INVALID_ACTIVITY", "kind and title are required");
  const activity = mutate((db) => {
    const existing = db.activities.find((a) => a.id === input.id);
    if (existing && existing.storeId !== actor.storeId) throw new ApiError(404, "NOT_FOUND", "No such activity");
    if (existing && existing.kind !== input.kind) throw new ApiError(422, "KIND_LOCKED", "An activity cannot change kind");
    const id = existing ? existing.id : newId("act", input.id, (x) => db.activities.some((a) => a.id === x));
    const next: Activity = { ...input, id, storeId: actor.storeId!, createdAt: existing?.createdAt ?? input.createdAt ?? today() };
    // Changing a published task's terms bumps its version: applicants agreed to the old one (§3.3).
    if (existing?.task && next.task) {
      const changed = TERM_KEYS.some((k) => JSON.stringify(existing.task![k]) !== JSON.stringify(next.task![k]));
      next.task = { ...next.task, version: changed && existing.status === "active" ? existing.task.version + 1 : existing.task.version };
    }
    db.activities = existing ? db.activities.map((a) => (a.id === id ? next : a)) : [next, ...db.activities];
    return next;
  });
  return done({ activity }, { activities: [activity] }, origin);
}

/**
 * Writes generated personas back to activities.personas (brief → personas). Only when the activity has
 * none yet, or the merchant confirmed the overwrite. An activity not saved yet is skipped: the wizard
 * saves its personas with the rest of the draft. Returns whether it wrote.
 */
export function savePersonas(actor: Actor, activityId: string, personas: Persona[], overwrite: boolean, origin?: string) {
  let saved: Activity | undefined;
  mutate((db) => {
    const a = db.activities.find((x) => x.id === activityId);
    if (!a) return;
    if (a.storeId !== actor.storeId) throw new ApiError(404, "NOT_FOUND", "No such activity");
    if (a.personas?.length && !overwrite) return;
    a.personas = personas;
    saved = a;
  });
  if (!saved) return false;
  publish({ activities: [saved] }, origin);
  return true;
}

export function setRecruiting(actor: Actor, activityId: string, recruiting: boolean, origin?: string) {
  const activity = mutate((db) => {
    const a = ownActivity(db, actor, activityId);
    if (!a.task) throw new ApiError(422, "NOT_A_TASK", "Only tasks recruit");
    a.task = { ...a.task, recruiting: !!recruiting };
    return a;
  });
  return done({ activity }, { activities: [activity] }, origin);
}

export function addCandidate(actor: Actor, activityId: string, creatorId: string, origin?: string) {
  if (!creatorExists(creatorId)) throw new ApiError(404, "NOT_FOUND", "No such creator");
  const activity = mutate((db) => {
    const a = ownActivity(db, actor, activityId);
    if (!(a.candidates ?? []).includes(creatorId)) a.candidates = [...(a.candidates ?? []), creatorId];
    return a;
  });
  return done({ activity }, { activities: [activity] }, origin);
}

// ───────────── Invites and orders ─────────────

export function sendInvites(actor: Actor, activityId: string, creatorIds: string[], fee: Reward, visitSlot?: string, ids: Record<string, string> = {}, origin?: string) {
  if (!Array.isArray(creatorIds) || !creatorIds.length) throw new ApiError(422, "NO_CREATORS", "Pick at least one creator");
  if (!fee?.type) throw new ApiError(422, "INVALID_FEE", "fee.type is required");
  const created = mutate((db) => {
    const a = ownActivity(db, actor, activityId);
    const t = today();
    const out: CollabRow[] = [];
    for (const creatorId of new Set(creatorIds)) {
      if (!creatorExists(creatorId)) continue;
      // unique(activityId, creatorId): re-inviting the same creator creates nothing.
      if (db.collabs.some((c) => c.activityId === activityId && c.creatorId === creatorId)) continue;
      const collab: CollabRow = {
        id: newId("co", ids[creatorId], (x) => db.collabs.some((c) => c.id === x)),
        activityId,
        creatorId,
        source: "invite",
        stage: "awaiting_reply",
        due: dueFor("awaiting_reply", t, a),
        updatedAt: t,
        fee: { ...fee },
        visitSlot,
        draftVersion: 0,
        history: [{ at: t, key: "invited" }],
        rowVersion: 0,
      };
      db.collabs.unshift(collab);
      out.push(collab);
    }
    return out;
  });
  return done({ created: created.length, skipped: creatorIds.length - created.length, collabs: created }, { collabs: created }, origin);
}

export function runCommand(actor: Actor, collabId: string, action: CollabAction, expectedStage?: CollabStage, origin?: string) {
  const rule = action && RULES[action.type as keyof typeof RULES];
  if (!rule) throw new ApiError(422, "UNKNOWN_COMMAND", `Unknown command ${action?.type}`);
  const result = mutate((db) => {
    const c = db.collabs.find((x) => x.id === collabId);
    const activity = c && db.activities.find((a) => a.id === c.activityId);
    const mine = c && (actor.role === "merchant" ? activity?.storeId === actor.storeId : c.creatorId === actor.creatorId);
    if (!c || !mine) throw new ApiError(404, "NOT_FOUND", "No such order");

    // Who may act is fixed per command, not read from the stage (§4). The merchant's "simulate" buttons
    // send creator commands, which only demo mode accepts.
    let by: "merchant" | "creator" | "system" = actor.role;
    if (rule.by !== "either" && rule.by !== actor.role) {
      if (!(DEMO_MODE && actor.role === "merchant" && rule.by === "creator")) throw new ApiError(403, "NOT_YOUR_TURN", `${rule.command} is the ${rule.by}'s step`);
      by = "system";
    }
    if (expectedStage && c.stage !== expectedStage) throw new ApiError(409, "STAGE_CONFLICT", "The order has moved on", { collab: c });

    const t = today();
    const out = applyAction(c, action, { today: t, profile: withEdits(getProfile(c.creatorId), db.profileEdits[c.creatorId]), activity, nonce: String(Date.now()), handle: creators.find((x) => x.id === c.creatorId)?.handle });
    if (!out.ok) {
      const status = out.code === "STAGE_CONFLICT" || out.code === "QUOTE_ALREADY_SENT" ? 409 : 422;
      throw new ApiError(status, out.code, out.code, { collab: c });
    }
    const next: CollabRow = { ...out.collab, rowVersion: c.rowVersion + 1 } as CollabRow;
    if (out.event) next.history[next.history.length - 1] = { ...out.event, by };
    db.collabs = db.collabs.map((x) => (x.id === c.id ? next : x));

    // A "continue inviting" order the creator answers settles its application too.
    let app: Application | undefined;
    if (next.applicationId && c.stage === "awaiting_reply") {
      const status = next.stage === "awaiting_visit" ? "accepted" : next.stage === "declined" ? "rejected" : undefined;
      if (status) {
        db.applications = db.applications.map((a) => (a.id === next.applicationId ? (app = { ...a, status }) : a));
      }
    }
    return { collab: next, app, stamp: out.stamp, event: out.event };
  });
  return done(
    { collab: result.collab, stamp: result.stamp, events: result.event ? [result.event] : [] },
    { collabs: [result.collab], applications: result.app ? [result.app] : undefined },
    origin,
  );
}

// ───────────── Applications ─────────────

export function creatorApply(actor: Actor, activityId: string, note: string, slot: string, id?: string, origin?: string) {
  if (!slot?.trim()) throw new ApiError(422, "SLOT_REQUIRED", "Pick a visit time");
  const app = mutate((db) => {
    const a = db.activities.find((x) => x.id === activityId);
    if (!a?.task || a.status !== "active") throw new ApiError(404, "NOT_FOUND", "No such task");
    if (!a.task.recruiting) throw new ApiError(409, "NOT_RECRUITING", "This task has stopped recruiting");
    if (a.task.applyDeadline && a.task.applyDeadline < today()) throw new ApiError(422, "DEADLINE_PASSED", "Applications are closed");
    if (db.applications.some((x) => x.activityId === activityId && x.creatorId === actor.creatorId)) throw new ApiError(409, "ALREADY_APPLIED", "You have applied");
    if ((remainingSlots(a, db.collabs) ?? 0) <= 0) throw new ApiError(409, "TASK_FULL", "No spots left");
    const row: Application = {
      id: newId("ap", id, (x) => db.applications.some((p) => p.id === x)),
      activityId,
      creatorId: actor.creatorId!,
      note: note?.trim() ?? "",
      slot: slot.trim(),
      status: "pending",
      termsVersion: a.task.version,
      createdAt: today(),
    };
    db.applications.unshift(row);
    return row;
  });
  return done({ application: app }, { applications: [app] }, origin);
}

/** Demo only: a creator from the pool applies, so a one-screen demo can show the merchant's side. */
export function simulateApplication(actor: Actor, activityId: string, id?: string, origin?: string) {
  if (!DEMO_MODE) throw new ApiError(404, "NOT_FOUND", "Not available");
  const app = mutate((db) => {
    const a = ownActivity(db, actor, activityId);
    const taken = new Set([...db.applications, ...db.collabs].filter((x) => x.activityId === activityId).map((x) => x.creatorId));
    const creatorId = APPLICANT_POOL.find((c) => !taken.has(c));
    if (!creatorId) throw new ApiError(409, "POOL_EMPTY", "Everyone in the demo pool has applied");
    const row: Application = {
      id: newId("ap", id, (x) => db.applications.some((p) => p.id === x)),
      activityId,
      creatorId,
      note: { zh: "刚好这周末在附近，可以过来拍。", en: "I'm nearby this weekend and can come to film." },
      slot: { zh: "本周六 14:00", en: "This Saturday 2 PM" },
      status: "pending",
      termsVersion: a.task?.version ?? 1,
      createdAt: today(),
    };
    db.applications.unshift(row);
    return row;
  });
  return done({ application: app }, { applications: [app] }, origin);
}

/**
 * Turns an application into an order. The spot check and the insert happen in the same mutation,
 * which is what `UPDATE … WHERE slots_taken < slots` does in SQL: the last spot goes to one creator.
 */
function orderFromApplication(actor: Actor, appId: string, stage: "awaiting_visit" | "awaiting_reply", time: string | undefined, collabId?: string, origin?: string) {
  const out = mutate((db) => {
    const app = db.applications.find((a) => a.id === appId);
    const a = app && db.activities.find((x) => x.id === app.activityId);
    if (!app || !a || a.storeId !== actor.storeId) throw new ApiError(404, "NOT_FOUND", "No such application");
    if (app.status !== "pending" || app.collabId) throw new ApiError(409, "STAGE_CONFLICT", "This application has been handled", { application: app });
    if (!a.task) throw new ApiError(422, "NOT_A_TASK", "Only tasks take applications");
    if ((remainingSlots(a, db.collabs) ?? 0) <= 0) throw new ApiError(409, "TASK_FULL", "No spots left");
    if (db.collabs.some((c) => c.activityId === a.id && c.creatorId === app.creatorId)) throw new ApiError(409, "ALREADY_ORDERED", "This creator already has an order here");
    const t = today();
    const slot = time?.trim() || (typeof app.slot === "string" ? app.slot : app.slot.zh);
    const collab: CollabRow = {
      id: newId("co", collabId, (x) => db.collabs.some((c) => c.id === x)),
      activityId: a.id,
      creatorId: app.creatorId,
      source: "application",
      stage,
      due: stage === "awaiting_reply" ? addDaysSafe(t, 2) : dueFor(stage, t, a),
      updatedAt: t,
      fee: a.task.reward,
      visitSlot: slot,
      applicationId: app.id,
      draftVersion: 0,
      history: stage === "awaiting_reply" ? [{ at: t, key: "applied" }, { at: t, key: "invite_sent", params: { time: slot } }] : [{ at: t, key: "applied" }, { at: t, key: "application_accepted" }],
      rowVersion: 0,
    };
    db.collabs.unshift(collab);
    const nextApp: Application = { ...app, status: stage === "awaiting_reply" ? "invited" : "accepted", collabId: collab.id, invite: stage === "awaiting_reply" ? { time: slot } : app.invite };
    db.applications = db.applications.map((x) => (x.id === app.id ? nextApp : x));
    return { collab, app: nextApp };
  });
  return done({ collab: out.collab, application: out.app }, { collabs: [out.collab], applications: [out.app] }, origin);
}

function addDaysSafe(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const acceptApplication = (actor: Actor, id: string, collabId?: string, origin?: string) => orderFromApplication(actor, id, "awaiting_visit", undefined, collabId, origin);
export const inviteApplication = (actor: Actor, id: string, time: string, collabId?: string, origin?: string) => {
  if (!time?.trim()) throw new ApiError(422, "TIME_REQUIRED", "Propose a visit time");
  return orderFromApplication(actor, id, "awaiting_reply", time, collabId, origin);
};

export function rejectApplication(actor: Actor, id: string, origin?: string) {
  const app = mutate((db) => {
    const app = db.applications.find((a) => a.id === id);
    const a = app && db.activities.find((x) => x.id === app.activityId);
    if (!app || a?.storeId !== actor.storeId) throw new ApiError(404, "NOT_FOUND", "No such application");
    if (app.status !== "pending") throw new ApiError(409, "STAGE_CONFLICT", "This application has been handled", { application: app });
    const next: Application = { ...app, status: "rejected" };
    db.applications = db.applications.map((x) => (x.id === id ? next : x));
    return next;
  });
  return done({ application: app }, { applications: [app] }, origin);
}

// ───────────── Messages ─────────────

/** The store a creator's thread is with. The demo has one store; a creator may name another. */
function threadStore(db: DB, actor: Actor, storeId?: string) {
  if (actor.role === "merchant") return actor.storeId!;
  const id = storeId ?? db.stores[0].id;
  if (!db.stores.some((s) => s.id === id)) throw new ApiError(404, "NOT_FOUND", "No such store");
  return id;
}

export function sendMessage(actor: Actor, input: { creatorId?: string; storeId?: string; text: string; id?: string }, origin?: string) {
  const text = input.text?.trim();
  if (!text) throw new ApiError(422, "EMPTY_MESSAGE", "Write something first");
  if (text.length > 2000) throw new ApiError(422, "MESSAGE_TOO_LONG", "Keep it under 2000 characters");
  const creatorId = actor.role === "creator" ? actor.creatorId! : input.creatorId;
  if (!creatorId || !creatorExists(creatorId)) throw new ApiError(404, "NOT_FOUND", "No such creator");
  const out = mutate((db) => {
    const storeId = threadStore(db, actor, input.storeId);
    // A creator can open a thread only with a store they work with or applied to, or one that wrote first.
    if (actor.role === "creator") {
      const storeActs = new Set(db.activities.filter((a) => a.storeId === storeId).map((a) => a.id));
      const related =
        db.collabs.some((c) => c.creatorId === creatorId && storeActs.has(c.activityId)) ||
        db.applications.some((a) => a.creatorId === creatorId && storeActs.has(a.activityId)) ||
        db.messages.some((m) => m.storeId === storeId && m.creatorId === creatorId);
      if (!related) throw new ApiError(403, "NO_RELATION", "Apply or accept an invite before messaging this store");
    }
    const at = new Date().toISOString();
    const msg: MessageRow = { id: newId("m", input.id, (x) => db.messages.some((m) => m.id === x)), storeId, creatorId, from: actor.role, text, at };
    db.messages.push(msg);
    // Sending counts as reading the thread up to now.
    const read = upsertRead(db, { storeId, creatorId, side: actor.role, at });
    return { msg, read };
  });
  return done({ message: out.msg }, { messages: [out.msg], reads: [out.read] }, origin);
}

function upsertRead(db: DB, r: ReadRow) {
  const i = db.reads.findIndex((x) => x.storeId === r.storeId && x.creatorId === r.creatorId && x.side === r.side);
  if (i >= 0) db.reads[i] = r;
  else db.reads.push(r);
  return r;
}

export function markRead(actor: Actor, input: { creatorId?: string; storeId?: string }, origin?: string) {
  const creatorId = actor.role === "creator" ? actor.creatorId! : input.creatorId;
  if (!creatorId) throw new ApiError(422, "CREATOR_REQUIRED", "creatorId is required");
  const db0 = read();
  const storeId = threadStore(db0, actor, input.storeId);
  const last = db0.messages.filter((m) => m.storeId === storeId && m.creatorId === creatorId).at(-1)?.at;
  const seen = db0.reads.find((r) => r.storeId === storeId && r.creatorId === creatorId && r.side === actor.role)?.at ?? "";
  if (!last || seen >= last) return {};
  const r = mutate((db) => upsertRead(db, { storeId, creatorId, side: actor.role, at: last }));
  return done({}, { reads: [r] }, origin);
}

// ───────────── Creator profile ─────────────

export function saveProfile(actor: Actor, edits: CreatorProfileEdits, origin?: string) {
  const clean: CreatorProfileEdits = {};
  if (edits.handles) clean.handles = edits.handles;
  if (Array.isArray(edits.categories)) clean.categories = edits.categories;
  if (Array.isArray(edits.reachAreas)) clean.reachAreas = edits.reachAreas;
  if (Array.isArray(edits.slots)) clean.slots = edits.slots;
  if (edits.quote) {
    const min = Math.max(0, Number(edits.quote.min) || 0);
    clean.quote = { min, max: Math.max(min, Number(edits.quote.max) || min) };
  }
  const id = actor.creatorId!;
  const merged = mutate((db) => (db.profileEdits[id] = { ...db.profileEdits[id], ...clean }));
  return done({ profileEdits: merged }, { profileEdits: { [id]: merged } }, origin);
}

export function resetDemo() {
  if (!DEMO_MODE) throw new ApiError(404, "NOT_FOUND", "Not available");
  resetToSeed();
  publishReset();
  return { ok: true };
}
