"use client";

import { Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { StageBadge } from "@/components/merchant/stage-badge";
import { DueText } from "@/components/merchant/order-drawer";
import { useRewardLabel } from "@/components/merchant/reward";
import { LIFECYCLE, ownerOf, useDemo } from "@/lib/demo/store";
import { lifecycleIndex } from "@/lib/demo/orders";
import { useText } from "@/lib/demo/text";
import { areaName, stores } from "@/lib/mock/merchant";
import { cn, formatRM } from "@/lib/utils";
import type { Collaboration } from "@/types";

/** The verb on the creator's button for a stage, or null when it isn't their turn. */
export function actionKey(c: Collaboration): string | null {
  switch (c.stage) {
    case "awaiting_reply":
      return c.fee.type === "creator_quote" ? "quote" : "accept";
    case "negotiating":
      return "acceptCounter";
    case "awaiting_visit":
      return "checkin";
    case "awaiting_draft":
      return "draft";
    case "revising":
      return "redraft";
    case "awaiting_publish":
      return "publish";
    default:
      return null;
  }
}

/** Store, activity and the store's area for an order. */
export function useCollabContext(c: Collaboration | undefined) {
  const { activities } = useDemo();
  const tx = useText();
  const locale = useLocale();
  const activity = activities.find((a) => a.id === c?.activityId);
  const store = stores.find((s) => s.id === activity?.storeId) ?? stores[0];
  return { activity, store, storeName: tx(store.name), title: activity ? tx(activity.title) : "", area: areaName(store.area, locale) };
}

/** One-line status for when the creator is waiting, in their words. */
export function useWaitingLine() {
  const t = useTranslations("cr.wait");
  return (c: Collaboration) => t(c.stage, { v: c.draftVersion, amount: formatRM(c.quote ?? c.counterQuote ?? 0) });
}

/** 合作卡: store, activity, fee, and either the creator's one button or a status line. */
export function CollabCard({ collab: c }: { collab: Collaboration }) {
  const t = useTranslations("cr");
  const reward = useRewardLabel();
  const wait = useWaitingLine();
  const { activity, storeName, title } = useCollabContext(c);
  const action = actionKey(c);
  const mine = ownerOf(c.stage) === "creator";

  return (
    <article className="relative flex gap-3 rounded-card border border-line bg-surface p-3 transition-colors hover:border-ink-faint">
      <img src={activity?.coverImage} alt="" className="size-14 shrink-0 rounded-[10px] object-cover" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate text-[15px] font-semibold text-ink">
            {/* The whole card opens the order; the button below opens it with its sheet ready. */}
            <Link href={`/creator/c/${c.id}`} className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none">
              {storeName}
            </Link>
          </h3>
          <StageBadge stage={c.stage} className="relative" />
        </div>
        <p className="truncate text-[13px] text-ink-muted">{title}</p>
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-[13px] font-semibold text-sambal-hover">{reward(c.fee)}</p>
          {mine && action ? (
            <Link
              href={`/creator/c/${c.id}?do=1`}
              className="relative z-10 inline-flex h-9 shrink-0 items-center rounded-control border border-kopi/80 bg-surface px-3 text-[13px] font-semibold text-kopi transition-colors hover:bg-surface-2"
            >
              {t(`action.${action}`)}
            </Link>
          ) : (
            <p className="shrink-0 truncate text-xs text-ink-muted">
              {ownerOf(c.stage) === "none" ? t(`end.${c.stage}`) : wait(c)}
            </p>
          )}
        </div>
        {mine && <DueText due={c.due} stage={c.stage} className="mt-1 block text-xs" />}
      </div>
    </article>
  );
}

/** The shared 7-step lifecycle, vertical: seven columns don't fit a phone. */
export function StageProgress({ stage }: { stage: Collaboration["stage"] }) {
  const t = useTranslations("orders.line");
  const at = lifecycleIndex(stage);
  const closed = stage === "declined" || stage === "cancelled";
  return (
    <ol className="flex flex-col" aria-label={t("label")}>
      {LIFECYCLE.map((s, i) => {
        const done = !closed && (i < at || stage === "done");
        const current = !closed && i === at && stage !== "done";
        return (
          <li key={s} className="relative flex items-center gap-3 pb-3 last:pb-0" aria-current={current ? "step" : undefined}>
            {i < LIFECYCLE.length - 1 && <span className={cn("absolute left-[9px] top-5 h-[calc(100%-12px)] w-0.5", done ? "bg-kopi" : "bg-line")} aria-hidden />}
            <span
              className={cn(
                "relative grid size-5 shrink-0 place-items-center rounded-full border-2",
                done ? "border-kopi bg-kopi text-white" : current ? "border-sambal bg-surface" : "border-line bg-surface",
              )}
            >
              {done && <Check className="size-3" strokeWidth={3} aria-hidden />}
              {current && <span className="size-2 rounded-full bg-sambal" aria-hidden />}
            </span>
            <span className={cn("text-[13px]", current ? "font-semibold text-ink" : done ? "text-ink-muted" : "text-ink-faint")}>{t(s)}</span>
          </li>
        );
      })}
    </ol>
  );
}
