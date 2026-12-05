// The order (collaboration) state machine, shared by the server (the authority) and the
// client (optimistic updates). DESIGN-BACKEND.md §4 is the source of this table: change both together.
// Pure: no React, no storage, no clock. "today" is passed in.

import type { Activity, Collaboration, CollabEvent, CollabStage, CreatorProfile } from "@/types";

export type CollabAction =
  | { type: "simulate_accept" }
  | { type: "simulate_decline"; reason?: string }
  | { type: "creator_quote"; amount: number }
  | { type: "confirm_quote" }
  | { type: "counter_quote"; amount: number }
  | { type: "simulate_accept_counter" }
  | { type: "simulate_visit" }
  | { type: "simulate_draft" }
  | { type: "approve" }
  | { type: "request_changes"; note: string }
  | { type: "simulate_publish"; url?: string }
  | { type: "accept_link" }
  | { type: "reject_link"; note: string }
  | { type: "remind" }
  | { type: "cancel"; reason: string };

export type ActionType = CollabAction["type"];
export type ActorRole = "merchant" | "creator";

export const CLOSED: CollabStage[] = ["done", "declined", "cancelled"];

/**
 * Who may send each action, from which stages, and the command name used in the API docs.
 * `by: "creator"` actions are also accepted from the merchant in demo mode (the drawer's
 * "simulate" buttons), recorded with actor "system".
 */
export const RULES: Record<ActionType, { command: string; by: ActorRole | "either"; from: CollabStage[] | "open" }> = {
  simulate_accept: { command: "accept_invite", by: "creator", from: ["awaiting_reply"] },
  simulate_decline: { command: "decline_invite", by: "creator", from: ["awaiting_reply"] },
  creator_quote: { command: "quote", by: "creator", from: ["awaiting_reply"] },
  confirm_quote: { command: "confirm_quote", by: "merchant", from: ["quoted"] },
  counter_quote: { command: "counter_quote", by: "merchant", from: ["quoted"] },
  simulate_accept_counter: { command: "accept_counter", by: "creator", from: ["negotiating"] },
  simulate_visit: { command: "mark_visited", by: "creator", from: ["awaiting_visit"] },
  simulate_draft: { command: "submit_draft", by: "creator", from: ["awaiting_draft", "revising"] },
  approve: { command: "approve_draft", by: "merchant", from: ["in_review"] },
  request_changes: { command: "request_changes", by: "merchant", from: ["in_review"] },
  simulate_publish: { command: "submit_post_link", by: "creator", from: ["awaiting_publish"] },
  accept_link: { command: "accept_link", by: "merchant", from: ["awaiting_check"] },
  reject_link: { command: "reject_link", by: "merchant", from: ["awaiting_check"] },
  remind: { command: "remind", by: "either", from: "open" },
  cancel: { command: "cancel", by: "either", from: "open" },
};

export type MachineError =
  | "STAGE_CONFLICT"
  | "QUOTE_REQUIRED"
  | "INVALID_AMOUNT"
  | "NOTE_REQUIRED"
  | "INVALID_URL"
  | "LINK_PLATFORM_MISMATCH"
  | "QUOTE_ALREADY_SENT"
  | "QUOTE_OUT_OF_RANGE";

export interface MachineContext {
  today: string;
  profile: CreatorProfile;
  activity?: Activity;
  /** Used to make a demo post URL when the creator gives none. */
  nonce?: string;
  /** The creator's handle, for that demo URL. */
  handle?: string;
}

export type MachineResult = { ok: true; collab: Collaboration; event?: CollabEvent; stamp?: string } | { ok: false; code: MachineError };

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const later = (a: string | undefined, fallback: string) => (a && /^\d{4}-\d{2}-\d{2}$/.test(a) ? a : fallback);

/**
 * The deadline of the step an order enters. Business dates win when the activity has them
 * (§4 "due 不是固定字段"); review and checks are one-day SLAs; replies get three days.
 */
export function dueFor(stage: CollabStage, today: string, activity?: Activity): string {
  const brief = activity?.brief;
  const task = activity?.task;
  switch (stage) {
    case "awaiting_reply":
      return addDays(today, 3);
    case "quoted":
    case "negotiating":
      return addDays(today, 2);
    case "awaiting_visit":
      return later(brief?.visitTo, addDays(today, 4));
    case "awaiting_draft":
      return later(brief?.draftDue ?? task?.draftDue, addDays(today, 3));
    case "revising":
      return addDays(today, 2);
    case "in_review":
    case "awaiting_check":
      return addDays(today, 1);
    case "awaiting_publish":
      return later(brief?.publishDue ?? task?.publishDue, addDays(today, 3));
    default:
      return today;
  }
}

/** The stamp the creator app presses after an action (DESIGN-CREATOR.md). */
const STAMPS: Partial<Record<ActionType, string>> = {
  simulate_accept: "accepted",
  creator_quote: "quoted",
  simulate_accept_counter: "accepted",
  simulate_visit: "visited",
  simulate_draft: "submitted",
  simulate_publish: "submitted",
};

const HOSTS: Record<string, RegExp> = {
  tiktok: /(^|\.)tiktok\.com$/i,
  xiaohongshu: /(^|\.)(xiaohongshu\.com|xhslink\.com)$/i,
  instagram: /(^|\.)instagram\.com$/i,
  youtube: /(^|\.)(youtube\.com|youtu\.be)$/i,
};

/** A plausible post link for the simulated publish, on the platform the activity asked for. */
function samplePostUrl(platform: string, handle: string, nonce: string | number) {
  if (platform === "instagram") return `https://www.instagram.com/reel/${nonce}/`;
  if (platform === "youtube") return `https://www.youtube.com/shorts/${nonce}`;
  if (platform === "xiaohongshu") return `https://www.xiaohongshu.com/explore/${nonce}`;
  return `https://www.tiktok.com/@${handle}/video/${nonce}`;
}

/** Checks a post link: http(s), a known platform, and the platform the activity asked for. */
export function checkPostUrl(url: string, platform?: string): MachineError | null {
  let host: string;
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return "INVALID_URL";
    host = u.hostname;
  } catch {
    return "INVALID_URL";
  }
  const hit = Object.entries(HOSTS).find(([, re]) => re.test(host));
  if (!hit) return "INVALID_URL";
  if (platform && hit[0] !== platform) return "LINK_PLATFORM_MISMATCH";
  return null;
}

function deliverablePlatform(a?: Activity) {
  return a?.brief?.deliverable.platform ?? a?.task?.platform;
}

export function applyAction(c: Collaboration, a: CollabAction, ctx: MachineContext): MachineResult {
  const rule = RULES[a.type];
  const open = !CLOSED.includes(c.stage);
  if (rule.from === "open" ? !open : !rule.from.includes(c.stage)) return { ok: false, code: "STAGE_CONFLICT" };

  const { today, profile, activity } = ctx;
  const ev = (key: string, params?: CollabEvent["params"]): CollabEvent => ({ at: today, key, params });
  const next = (stage: CollabStage, e: CollabEvent, patch: Partial<Collaboration> = {}): MachineResult => ({
    ok: true,
    collab: { ...c, ...patch, stage, due: dueFor(stage, today, activity), updatedAt: today, history: [...c.history, e] },
    event: e,
    stamp: STAMPS[a.type],
  });

  switch (a.type) {
    case "simulate_accept": {
      // Quote-type invites go through 已报价; the demo picks a quote from the creator's own range.
      if (c.fee.type === "creator_quote") {
        // Library bloggers have no range: the demo quotes 90% of the merchant's ceiling (RM 600 if none),
        // then keeps it inside the store's range.
        const raw = profile.quote
          ? Math.round((profile.quote.min + 100) / 50) * 50
          : Math.round(((c.fee.amount ?? 650) * 0.9) / 50) * 50;
        const quote = Math.min(c.fee.amount ?? raw, Math.max(c.fee.min ?? 0, raw));
        return next("quoted", ev("quoted", { amount: quote }), { quote });
      }
      return next("awaiting_visit", ev("accepted"));
    }
    case "simulate_decline":
      return next("declined", ev("declined"), a.reason ? { cancelReason: a.reason } : {});
    case "creator_quote":
      if (c.fee.type !== "creator_quote") return { ok: false, code: "STAGE_CONFLICT" };
      // One quote per order (优化2): a creator can't quote again once a quote exists.
      if (c.quote != null) return { ok: false, code: "QUOTE_ALREADY_SENT" };
      if (!(a.amount > 0)) return { ok: false, code: "INVALID_AMOUNT" };
      // 优化3: the quote must sit inside the store's range.
      if ((c.fee.min != null && a.amount < c.fee.min) || (c.fee.amount != null && a.amount > c.fee.amount)) return { ok: false, code: "QUOTE_OUT_OF_RANGE" };
      return next("quoted", ev("quoted", { amount: a.amount }), { quote: a.amount });
    case "confirm_quote":
      if (!c.quote) return { ok: false, code: "QUOTE_REQUIRED" };
      return next("awaiting_visit", ev("quote_confirmed"), { fee: { type: "fixed", amount: c.quote } });
    case "counter_quote":
      if (!(a.amount > 0)) return { ok: false, code: "INVALID_AMOUNT" };
      return next("negotiating", ev("counter_sent", { amount: a.amount }), { counterQuote: a.amount });
    case "simulate_accept_counter":
      if (!c.counterQuote) return { ok: false, code: "QUOTE_REQUIRED" };
      return next("awaiting_visit", ev("counter_accepted"), { fee: { type: "fixed", amount: c.counterQuote } });
    case "simulate_visit":
      return next("awaiting_draft", ev("visited"));
    case "simulate_draft": {
      const version = c.draftVersion + 1;
      const works = profile.recentWorks;
      // No work samples (library bloggers): keep the earlier image, if any; the UI shows a placeholder.
      const draftImage = works.length ? works[version % works.length].image : c.draftImage;
      return next("in_review", ev("draft_submitted", { version }), { draftVersion: version, draftImage });
    }
    case "approve":
      return next("awaiting_publish", ev("approved"));
    case "request_changes":
      if (!a.note?.trim()) return { ok: false, code: "NOTE_REQUIRED" };
      return next("revising", ev("changes_requested", { note: a.note.trim() }), { revisionNote: a.note.trim() });
    case "simulate_publish": {
      let url = a.url?.trim();
      if (url) {
        const bad = checkPostUrl(url, deliverablePlatform(activity));
        if (bad) return { ok: false, code: bad };
      } else {
        const platform = deliverablePlatform(activity) ?? profile.social[0]?.platform ?? "tiktok";
        const handle = ctx.handle ?? "creator";
        url = samplePostUrl(platform, handle, ctx.nonce ?? Date.now());
      }
      return next("awaiting_check", ev("link_submitted"), { postUrl: url });
    }
    case "accept_link":
      return next("done", ev("link_accepted"));
    case "reject_link":
      if (!a.note?.trim()) return { ok: false, code: "NOTE_REQUIRED" };
      return next("awaiting_publish", ev("link_rejected", { note: a.note.trim() }));
    case "remind":
      return { ok: true, collab: { ...c, updatedAt: today, history: [...c.history, ev("reminded")] }, event: ev("reminded") };
    case "cancel":
      if (!a.reason?.trim()) return { ok: false, code: "NOTE_REQUIRED" };
      return next("cancelled", ev("cancelled", { reason: a.reason.trim() }), { cancelReason: a.reason.trim() });
  }
}

/** Spots left on a task: live orders from applications use a spot; declined and cancelled ones free it. */
export function remainingSlots(activity: Activity, collabs: Pick<Collaboration, "activityId" | "source" | "stage">[]) {
  if (!activity.task) return undefined;
  const used = collabs.filter((c) => c.activityId === activity.id && c.source === "application" && !["declined", "cancelled"].includes(c.stage)).length;
  return Math.max(0, activity.task.slots - used);
}
