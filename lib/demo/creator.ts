// Read-only views of the shared demo store for the creator side (DESIGN-CREATOR.md §6).
// Nothing here writes to the store.

import type { Activity, Application, Collaboration, CreatorProfile } from "@/types";
import { CLOSED_STAGES, ownerOf, remainingSlots } from "./store";
import { daysFromToday, reaches } from "@/lib/mock/merchant";

export { creatorIdByHandle, withEdits } from "@/lib/domain/catalog";

/** 等你处理 / 进行中 / 已结束, sorted as the design asks. */
export function groupCollabs(collabs: Collaboration[], creatorId: string) {
  const mine = collabs.filter((c) => c.creatorId === creatorId);
  return {
    todo: mine.filter((c) => ownerOf(c.stage) === "creator").sort((a, b) => a.due.localeCompare(b.due)),
    active: mine.filter((c) => ownerOf(c.stage) === "merchant").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    past: mine.filter((c) => CLOSED_STAGES.includes(c.stage)).sort((a, b) => b.due.localeCompare(a.due)),
  };
}

/**
 * Earnings rules (also stated at the bottom of the page):
 * paid = fixed fees of finished jobs; pending = fixed fees of jobs still running;
 * exchanges are counted, not priced; unconfirmed quotes are listed without guessing an amount.
 */
export function earningsOf(collabs: Collaboration[], creatorId: string) {
  const mine = collabs.filter((c) => c.creatorId === creatorId && !["declined", "cancelled"].includes(c.stage));
  const fixed = mine.filter((c) => c.fee.type === "fixed");
  const running = (c: Collaboration) => !CLOSED_STAGES.includes(c.stage);
  return {
    paid: fixed.filter((c) => c.stage === "done").reduce((n, c) => n + (c.fee.amount ?? 0), 0),
    pending: fixed.filter(running).reduce((n, c) => n + (c.fee.amount ?? 0), 0),
    pendingCount: fixed.filter(running).length,
    exchanges: mine.filter((c) => c.fee.type === "experience").length,
    unpriced: mine.filter((c) => c.fee.type === "creator_quote" && running(c)).length,
    rows: [...fixed, ...mine.filter((c) => c.fee.type === "experience")].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  };
}

export type OppFilter = "all" | "cash" | "weekend" | "soon";

/** Public tasks recruiting in the creator's areas, soonest deadline first. */
export function opportunitiesFor(activities: Activity[], collabs: Collaboration[], applications: Application[], creatorId: string, reach: string[], homeArea: string, filter: OppFilter) {
  return activities
    .filter((a) => a.kind === "task" && a.task && a.status === "active" && reaches(reach, a.task.area))
    .map((a) => ({
      activity: a,
      left: remainingSlots(a, collabs) ?? 0,
      applied: applications.some((x) => x.activityId === a.id && x.creatorId === creatorId),
    }))
    .filter(({ activity }) => {
      const t = activity.task!;
      if (filter === "cash") return t.reward.type === "fixed";
      if (filter === "weekend") return /周末|周六|周日|weekend|sat|sun/i.test(t.visitTimes);
      if (filter === "soon") return daysFromToday(t.applyDeadline) <= 7;
      return true;
    })
    .sort((x, y) => x.activity.task!.applyDeadline.localeCompare(y.activity.task!.applyDeadline) || Number(y.activity.task!.area === homeArea) - Number(x.activity.task!.area === homeArea));
}

/** The one AI line on the creator side: a quote range taken from the creator's own numbers, never invented. */
export function quoteSuggestion(profile: CreatorProfile, cap?: number) {
  const round = (n: number) => Math.round(n / 50) * 50;
  // No own range (library bloggers): no suggestion rather than a guessed one.
  const q = profile.quote;
  if (!q || profile.medianPlays == null) return undefined;
  const high = round((q.min + q.max) / 2);
  return { low: round(q.min), high: cap ? Math.min(high, cap) : high, median: profile.medianPlays as number, visits: profile.visitsInArea };
}
