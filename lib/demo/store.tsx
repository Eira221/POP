"use client";

// The front end's data store. Since the backend landed, the server is the source of truth:
//  - first load: GET /api/v1/bootstrap (what this signed-in side may see)
//  - live: /api/v1/stream (SSE) pushes every change, from this tab, the other side, or another device
//  - writes: each action updates the screen at once (optimistic, using the same rules as the server,
//    lib/domain/machine.ts) and then calls the API; if the server refuses, the store reloads its truth.
// useDemo()'s shape did not change, so pages and components did not need to.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Activity, Application, Collaboration, CollabStage, CreatorProfileEdits, Message, Reward } from "@/types";
import { APPLICANT_POOL, TODAY, addDays, getProfile } from "@/lib/mock/merchant";
import { applyAction, remainingSlots as remaining, type CollabAction } from "@/lib/domain/machine";
import { API_BASE, ApiClientError, api, newId } from "@/lib/client/api";
import { getSession, signOut } from "@/lib/demo/session";

export type { CollabAction } from "@/lib/domain/machine";

type Side = "merchant" | "creator";

interface State {
  activities: Activity[];
  collabs: Collaboration[];
  applications: Application[];
  messages: Message[];
  /** Last time each side opened each thread (keyed by creator id). */
  reads: Record<Side, Record<string, string>>;
  profileEdits: Record<string, CreatorProfileEdits>;
}

const EMPTY: State = { activities: [], collabs: [], applications: [], messages: [], reads: { merchant: {}, creator: {} }, profileEdits: {} };

type Changes = Partial<Omit<State, "reads">> & { reads?: Partial<State["reads"]> };

/** Upserts rows by id: known rows are replaced in place, new ones go first (or last, for messages). */
function upsert<T extends { id: string }>(list: T[], rows: T[] | undefined, append = false): T[] {
  if (!rows?.length) return list;
  const byId = new Map(rows.map((r) => [r.id, r]));
  const next = list.map((x) => byId.get(x.id) ?? x);
  const fresh = rows.filter((r) => !list.some((x) => x.id === r.id));
  return append ? [...next, ...fresh] : [...fresh, ...next];
}

function merge(s: State, c: Changes): State {
  return {
    activities: upsert(s.activities, c.activities),
    collabs: upsert(s.collabs, c.collabs),
    applications: upsert(s.applications, c.applications),
    messages: upsert(s.messages, c.messages, true),
    reads: c.reads ? { merchant: { ...s.reads.merchant, ...c.reads.merchant }, creator: { ...s.reads.creator, ...c.reads.creator } } : s.reads,
    profileEdits: c.profileEdits ? { ...s.profileEdits, ...c.profileEdits } : s.profileEdits,
  };
}

interface Store extends State {
  ready: boolean;
  /** Whether the live connection is open. */
  live: boolean;
  /** The server has a model key (AI features run on Qwen rather than rules). */
  aiEnabled: boolean;
  upsertActivity: (a: Activity) => void;
  sendInvites: (activityId: string, creatorIds: string[], fee: Reward, visitSlot?: string) => number;
  addCandidate: (activityId: string, creatorId: string) => void;
  updateCollab: (id: string, action: CollabAction) => void;
  simulateApplication: (activityId: string) => Application | undefined;
  acceptApplication: (id: string) => string | undefined;
  inviteApplication: (id: string, time: string) => string | undefined;
  rejectApplication: (id: string) => void;
  setRecruiting: (activityId: string, recruiting: boolean) => void;
  /** Creator side: apply to a public task with a note and a visit time. */
  creatorApply: (activityId: string, creatorId: string, note: string, slot: string) => void;
  sendMessage: (creatorId: string, from: Side, text: string) => void;
  markRead: (creatorId: string, side: Side) => void;
  saveProfile: (creatorId: string, edits: CreatorProfileEdits) => void;
  reset: () => void;
}

const Ctx = createContext<Store | null>(null);

/** Spots left on a task: confirmed or pending-reply orders from applications use a spot; cancelled ones free it. */
export function remainingSlots(activity: Activity, collabs: Collaboration[]) {
  return remaining(activity, collabs);
}

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("api");
  const [state, setState] = useState<State>(EMPTY);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  // Mirrors state so actions can compute their optimistic result and return it synchronously.
  const ref = useRef<State>(EMPTY);
  const apply = useCallback((fn: (s: State) => State) => {
    ref.current = fn(ref.current);
    setState(ref.current);
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await api<State & { ai: { enabled: boolean } }>("/bootstrap");
      const { ai, ...rest } = data;
      ref.current = { ...EMPTY, ...rest };
      setState(ref.current);
      setAiEnabled(!!ai?.enabled);
      setReady(true);
    } catch (e) {
      if (e instanceof ApiClientError && e.status === 401) {
        signOut();
        window.location.assign("/login");
        return;
      }
      toast.error(t("NETWORK"));
    }
  }, [t]);

  // First load, then live updates. The stream re-sends "ready" after every reconnect; reloading then
  // covers anything missed while it was down.
  useEffect(() => {
    let es: EventSource | null = null;
    let first = true;
    load();
    const token = getSession()?.token;
    es = new EventSource(`${API_BASE}/stream${token ? `?token=${encodeURIComponent(token)}` : ""}`);
    es.addEventListener("ready", () => {
      setLive(true);
      if (!first) load();
      first = false;
    });
    es.addEventListener("changes", (e) => apply((s) => merge(s, JSON.parse((e as MessageEvent).data))));
    es.addEventListener("reset", () => load());
    es.onerror = () => setLive(false);
    return () => es?.close();
  }, [load, apply]);

  /** Sends a write. On refusal: say why, then reload the server's truth over the optimistic copy. */
  const send = useCallback(
    (path: string, body: unknown, method = "POST") => {
      api(path, { method, body }).catch((e: unknown) => {
        const code = e instanceof ApiClientError ? e.code : "NETWORK";
        toast.error(t.has(code) ? t(code) : t("generic"));
        load();
      });
    },
    [t, load],
  );

  const upsertActivity = useCallback(
    (a: Activity) => {
      apply((s) => merge(s, { activities: [a] }));
      send(`/activities/${encodeURIComponent(a.id)}`, a, "PUT");
    },
    [apply, send],
  );

  const sendInvites = useCallback(
    (activityId: string, creatorIds: string[], fee: Reward, visitSlot?: string) => {
      // One order per creator per activity: re-sending to the same creator creates nothing new.
      const existing = new Set(ref.current.collabs.filter((c) => c.activityId === activityId).map((c) => c.creatorId));
      const fresh = creatorIds
        .filter((id) => !existing.has(id))
        .map<Collaboration>((creatorId) => ({
          id: newId("co"),
          activityId,
          creatorId,
          source: "invite",
          stage: "awaiting_reply",
          due: addDays(TODAY, 3),
          updatedAt: TODAY,
          fee: { ...fee },
          visitSlot,
          draftVersion: 0,
          history: [{ at: TODAY, key: "invited" }],
        }));
      apply((s) => merge(s, { collabs: fresh }));
      if (fresh.length) send(`/activities/${activityId}/invites`, { creatorIds: fresh.map((c) => c.creatorId), fee, visitSlot, ids: Object.fromEntries(fresh.map((c) => [c.creatorId, c.id])) });
      return fresh.length;
    },
    [apply, send],
  );

  const addCandidate = useCallback(
    (activityId: string, creatorId: string) => {
      apply((s) => ({
        ...s,
        activities: s.activities.map((a) => (a.id === activityId && !(a.candidates ?? []).includes(creatorId) ? { ...a, candidates: [...(a.candidates ?? []), creatorId] } : a)),
      }));
      send(`/activities/${activityId}/candidates`, { creatorId });
    },
    [apply, send],
  );

  const updateCollab = useCallback(
    (id: string, action: CollabAction) => {
      const before = ref.current.collabs.find((c) => c.id === id);
      if (!before) return;
      const activity = ref.current.activities.find((a) => a.id === before.activityId);
      const out = applyAction(before, action, { today: TODAY, profile: getProfile(before.creatorId), activity });
      if (out.ok) {
        const after = out.collab;
        apply((s) => {
          let applications = s.applications;
          // A "continue inviting" order that the creator accepts confirms the application too.
          if (after.applicationId && before.stage === "awaiting_reply") {
            const status = after.stage === "awaiting_visit" ? "accepted" : after.stage === "declined" ? "rejected" : undefined;
            if (status) applications = applications.map((a) => (a.id === after.applicationId ? { ...a, status } : a));
          }
          return { ...s, applications, collabs: s.collabs.map((c) => (c.id === id ? after : c)) };
        });
      }
      send(`/collabs/${id}/commands`, { action, expectedStage: before.stage });
    },
    [apply, send],
  );

  const simulateApplication = useCallback(
    (activityId: string) => {
      const s = ref.current;
      const taken = new Set([...s.applications, ...s.collabs].filter((a) => a.activityId === activityId).map((a) => a.creatorId));
      const creatorId = APPLICANT_POOL.find((id) => !taken.has(id));
      if (!creatorId) return undefined;
      const activity = s.activities.find((a) => a.id === activityId);
      const app: Application = {
        id: newId("ap"),
        activityId,
        creatorId,
        note: { zh: "刚好这周末在附近，可以过来拍。", en: "I'm nearby this weekend and can come to film." },
        slot: { zh: "本周六 14:00", en: "This Saturday 2 PM" },
        status: "pending",
        termsVersion: activity?.task?.version ?? 1,
        createdAt: TODAY,
      };
      apply((x) => merge(x, { applications: [app] }));
      send(`/activities/${activityId}/applications`, { simulate: true, id: app.id });
      return app;
    },
    [apply, send],
  );

  /** Creates the order for an application. Respects spots left so the last spot goes to one creator only. */
  const createOrder = useCallback(
    (appId: string, stage: CollabStage, time?: string): string | undefined => {
      const s = ref.current;
      const app = s.applications.find((a) => a.id === appId);
      const activity = app && s.activities.find((a) => a.id === app.activityId);
      if (!app || app.status !== "pending" || !activity?.task || app.collabId) return undefined;
      if ((remainingSlots(activity, s.collabs) ?? 0) <= 0) {
        toast.error(t("TASK_FULL"));
        return undefined;
      }
      const visitSlot = time ?? (typeof app.slot === "string" ? app.slot : app.slot.zh);
      const collab: Collaboration = {
        id: newId("co"),
        activityId: app.activityId,
        creatorId: app.creatorId,
        source: "application",
        stage,
        due: addDays(TODAY, stage === "awaiting_reply" ? 2 : 4),
        updatedAt: TODAY,
        fee: activity.task.reward,
        visitSlot,
        applicationId: app.id,
        draftVersion: 0,
        history: stage === "awaiting_reply" ? [{ at: TODAY, key: "applied" }, { at: TODAY, key: "invite_sent", params: { time: visitSlot } }] : [{ at: TODAY, key: "applied" }, { at: TODAY, key: "application_accepted" }],
      };
      const status: Application["status"] = stage === "awaiting_reply" ? "invited" : "accepted";
      apply((x) => merge(x, { collabs: [collab], applications: [{ ...app, status, collabId: collab.id, invite: stage === "awaiting_reply" ? { time: visitSlot } : app.invite }] }));
      send(`/applications/${appId}/${stage === "awaiting_reply" ? "invite" : "accept"}`, { collabId: collab.id, time });
      return collab.id;
    },
    [apply, send, t],
  );

  const acceptApplication = useCallback((id: string) => createOrder(id, "awaiting_visit"), [createOrder]);
  const inviteApplication = useCallback((id: string, time: string) => createOrder(id, "awaiting_reply", time), [createOrder]);

  const rejectApplication = useCallback(
    (id: string) => {
      apply((s) => ({ ...s, applications: s.applications.map((a) => (a.id === id && a.status === "pending" ? { ...a, status: "rejected" } : a)) }));
      send(`/applications/${id}/reject`, {});
    },
    [apply, send],
  );

  const setRecruiting = useCallback(
    (activityId: string, recruiting: boolean) => {
      apply((s) => ({ ...s, activities: s.activities.map((a) => (a.id === activityId && a.task ? { ...a, task: { ...a.task, recruiting } } : a)) }));
      send(`/activities/${activityId}/recruiting`, { recruiting });
    },
    [apply, send],
  );

  const creatorApply = useCallback(
    (activityId: string, creatorId: string, note: string, slot: string) => {
      const s = ref.current;
      if (s.applications.some((a) => a.activityId === activityId && a.creatorId === creatorId)) return;
      const activity = s.activities.find((a) => a.id === activityId);
      const app: Application = { id: newId("ap"), activityId, creatorId, note, slot, status: "pending", termsVersion: activity?.task?.version ?? 1, createdAt: TODAY };
      apply((x) => merge(x, { applications: [app] }));
      send(`/activities/${activityId}/applications`, { note, slot, id: app.id });
    },
    [apply, send],
  );

  const sendMessage = useCallback(
    (creatorId: string, from: Side, text: string) => {
      const at = new Date().toISOString();
      const msg: Message = { id: newId("m"), creatorId, from, text, at };
      // Sending counts as reading the thread up to now.
      apply((s) => ({ ...s, messages: [...s.messages, msg], reads: { ...s.reads, [from]: { ...s.reads[from], [creatorId]: at } } }));
      send("/messages", { creatorId, text, id: msg.id });
    },
    [apply, send],
  );

  const markRead = useCallback(
    (creatorId: string, side: Side) => {
      const s = ref.current;
      const last = s.messages.filter((m) => m.creatorId === creatorId).at(-1)?.at;
      if (!last || (s.reads[side][creatorId] ?? "") >= last) return;
      apply((x) => ({ ...x, reads: { ...x.reads, [side]: { ...x.reads[side], [creatorId]: last } } }));
      send("/messages/read", { creatorId });
    },
    [apply, send],
  );

  const saveProfile = useCallback(
    (creatorId: string, edits: CreatorProfileEdits) => {
      apply((s) => ({ ...s, profileEdits: { ...s.profileEdits, [creatorId]: { ...s.profileEdits[creatorId], ...edits } } }));
      send("/creator/me", edits, "PATCH");
    },
    [apply, send],
  );

  const reset = useCallback(() => {
    api("/demo/reset", { body: {} })
      .then(load)
      .catch(() => toast.error(t("generic")));
  }, [load, t]);

  const value = useMemo<Store>(
    () => ({
      ...state,
      ready,
      live,
      aiEnabled,
      upsertActivity,
      sendInvites,
      addCandidate,
      updateCollab,
      simulateApplication,
      acceptApplication,
      inviteApplication,
      rejectApplication,
      setRecruiting,
      creatorApply,
      sendMessage,
      markRead,
      saveProfile,
      reset,
    }),
    [state, ready, live, aiEnabled, upsertActivity, sendInvites, addCandidate, updateCollab, simulateApplication, acceptApplication, inviteApplication, rejectApplication, setRecruiting, creatorApply, sendMessage, markRead, saveProfile, reset],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDemo must be used inside DemoStoreProvider");
  return v;
}

/** Stages where the merchant is the one who needs to act. */
export const MERCHANT_STAGES: CollabStage[] = ["quoted", "in_review", "awaiting_check"];
export const CLOSED_STAGES: CollabStage[] = ["done", "declined", "cancelled"];

/** The shared lifecycle shown as a progress line in the order detail. */
export const LIFECYCLE: CollabStage[] = ["awaiting_reply", "awaiting_visit", "awaiting_draft", "in_review", "awaiting_publish", "awaiting_check", "done"];

export function ownerOf(stage: CollabStage): "merchant" | "creator" | "none" {
  if (CLOSED_STAGES.includes(stage)) return "none";
  return MERCHANT_STAGES.includes(stage) ? "merchant" : "creator";
}

/** Counts for an activity's header and list rows. */
export function activityStats(activity: Activity, collabs: Collaboration[], applications: Application[]) {
  const mine = collabs.filter((c) => c.activityId === activity.id);
  const apps = applications.filter((a) => a.activityId === activity.id);
  const confirmed = mine.filter((c) => !["awaiting_reply", "quoted", "negotiating", "declined", "cancelled"].includes(c.stage)).length;
  return {
    invited: mine.filter((c) => c.source === "invite").length,
    awaitingReply: mine.filter((c) => c.stage === "awaiting_reply").length,
    applied: apps.length,
    pendingApps: apps.filter((a) => a.status === "pending").length,
    invitedApps: apps.filter((a) => a.status === "invited").length,
    toReview: mine.filter((c) => c.stage === "in_review").length,
    toCheck: mine.filter((c) => c.stage === "awaiting_check").length,
    confirmed,
    published: mine.filter((c) => c.stage === "done").length,
    needsMe: mine.filter((c) => MERCHANT_STAGES.includes(c.stage)).length + apps.filter((a) => a.status === "pending").length,
    remainingSlots: remainingSlots(activity, collabs),
    total: mine.length,
  };
}

/** Threads by creator, newest first, with the unread count for one side. */
export function threadsFor(messages: Message[], reads: Record<string, string>, side: Side) {
  const by = new Map<string, Message[]>();
  for (const m of messages) by.set(m.creatorId, [...(by.get(m.creatorId) ?? []), m]);
  return [...by.entries()]
    .map(([creatorId, list]) => {
      const sorted = [...list].sort((a, b) => a.at.localeCompare(b.at));
      const seen = reads[creatorId] ?? "";
      return { creatorId, last: sorted[sorted.length - 1], messages: sorted, unread: sorted.filter((m) => m.from !== side && m.at > seen).length };
    })
    .sort((a, b) => b.last.at.localeCompare(a.last.at));
}
