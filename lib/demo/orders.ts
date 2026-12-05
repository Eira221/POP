// Helpers for the shared order views (订单管理, a campaign's 合作进度, a task's 达人合作).

import type { Activity, Collaboration, CollabStage, ContentFormat, Platform } from "@/types";
import { ownerOf } from "./store";

/** What the creator has to deliver for an activity. */
export function deliverableOf(a: Activity | undefined): { platform: Platform; format: ContentFormat; count: number } {
  if (a?.task) return { platform: a.task.platform, format: a.task.format, count: a.task.count };
  if (a?.brief) return a.brief.deliverable;
  return { platform: "tiktok", format: "short_video", count: 1 };
}

/** Status chips in this order on every order table. */
export const STAGE_ORDER: CollabStage[] = [
  "awaiting_reply",
  "quoted",
  "negotiating",
  "awaiting_visit",
  "awaiting_draft",
  "in_review",
  "revising",
  "awaiting_publish",
  "awaiting_check",
  "done",
  "declined",
  "cancelled",
];

/** Sort: waiting on the merchant first, then by deadline; closed orders last. */
export function orderRank(c: Collaboration) {
  const o = ownerOf(c.stage);
  return o === "merchant" ? 0 : o === "creator" ? 1 : 2;
}

export function sortOrders(list: Collaboration[]) {
  return [...list].sort((a, b) => orderRank(a) - orderRank(b) || a.due.localeCompare(b.due) || b.updatedAt.localeCompare(a.updatedAt));
}

/** Position on the shared lifecycle line, folding side stages onto the main ones. */
export function lifecycleIndex(stage: CollabStage) {
  const map: Partial<Record<CollabStage, number>> = {
    awaiting_reply: 0,
    quoted: 0,
    negotiating: 0,
    awaiting_visit: 1,
    awaiting_draft: 2,
    in_review: 3,
    revising: 3,
    awaiting_publish: 4,
    awaiting_check: 5,
    done: 6,
  };
  return map[stage] ?? -1;
}
