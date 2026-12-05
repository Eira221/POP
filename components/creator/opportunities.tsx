"use client";

import { useState } from "react";
import { ArrowLeft, Clock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { ToggleChip } from "@/components/ui/form-controls";
import { TaskPreview } from "@/components/merchant/task-preview";
import { useRewardLabel } from "@/components/merchant/reward";
import { useCreator } from "./creator-shell";
import { ApplySheet } from "./sheets";
import { Receipt } from "./receipt";
import { activityStats, useDemo } from "@/lib/demo/store";
import { opportunitiesFor, withEdits, type OppFilter } from "@/lib/demo/creator";
import { formatDate, useText } from "@/lib/demo/text";
import { areaName, currentStore, daysFromToday, getProfile } from "@/lib/mock/merchant";
import { cn } from "@/lib/utils";

/** 机会: public tasks recruiting around the creator. Invites never show here; they land in 合作. */
export function Opportunities() {
  const t = useTranslations("cr.opp");
  const tTax = useTranslations("taxonomy");
  const tFmt = useTranslations("orders.format");
  const locale = useLocale();
  const tx = useText();
  const reward = useRewardLabel();
  const { creatorId } = useCreator();
  const { activities, collabs, applications, profileEdits, ready } = useDemo();
  const [filter, setFilter] = useState<OppFilter>("all");
  if (!ready) return null;
  const profile = withEdits(getProfile(creatorId), profileEdits[creatorId]);
  const list = opportunitiesFor(activities, collabs, applications, creatorId, profile.reachAreas, profile.homeArea, filter);
  const here = areaName(profile.reachAreas[0] ?? profile.homeArea, locale);

  return (
    <div>
      <h1 className="font-display text-[28px] leading-tight text-ink">{t("title", { area: here })}</h1>
      <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
        {(["all", "cash", "weekend", "soon"] as const).map((f) => (
          <ToggleChip key={f} selected={filter === f} onClick={() => setFilter(f)} className="shrink-0">
            {t(`filters.${f}`)}
          </ToggleChip>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="py-16 text-center">
          <p className="font-semibold text-ink">{t("empty", { area: here })}</p>
          <button type="button" onClick={() => setFilter("all")} className="mt-2 text-sm text-ink-muted underline underline-offset-4 hover:text-ink">
            {t("clear")}
          </button>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {list.map(({ activity: a, left, applied }) => {
            const task = a.task!;
            const closed = !task.recruiting || left === 0;
            const urgent = left === 1 || daysFromToday(task.applyDeadline) <= 1;
            return (
              <li key={a.id} className={cn(closed && "opacity-60")}>
                <article className="relative overflow-hidden rounded-card border border-line bg-surface transition-colors hover:border-ink-faint">
                  <div className="relative">
                    <img src={a.coverImage} alt="" className="aspect-[16/10] w-full object-cover" />
                    <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-kopi/70 to-transparent" aria-hidden />
                    <p className="absolute bottom-2 left-3 right-3 truncate text-xs font-medium text-white">
                      {areaName(task.area, locale)} · {tx(currentStore.name)}
                    </p>
                    {applied && <span className="absolute right-2 top-2 rounded-full bg-mint px-2.5 py-1 text-xs font-bold text-kopi">{t("applied")}</span>}
                  </div>
                  <div className="p-3.5">
                    <h2 className="font-display text-[19px] leading-tight text-ink">
                      {closed ? (
                        tx(a.title)
                      ) : (
                        <Link href={`/creator/opportunities/${a.id}`} className="after:absolute after:inset-0">
                          {tx(a.title)}
                        </Link>
                      )}
                    </h2>
                    <p className="mt-2 inline-flex rounded-full bg-sambal-soft px-2.5 py-1 text-[13px] font-semibold text-sambal-hover">{reward(task.reward, { long: true })}</p>
                    <p className="mt-2 text-[13px] text-ink">{`${tTax(`platforms.${task.platform}`)} · ${tFmt(task.format)} × ${task.count}`}</p>
                    <p className={cn("mt-1 flex items-center gap-1 text-xs tabular-nums", urgent && !closed ? "text-warning-text" : "text-ink-muted")}>
                      {urgent && !closed && <Clock className="size-3.5" aria-hidden />}
                      {closed ? t("closed") : [task.visitTimes, t("left", { n: left }), t("deadline", { date: formatDate(task.applyDeadline, locale) })].join(" · ")}
                    </p>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Task detail: the same component as the public /t/[id] page, with a real apply button. */
export function OpportunityDetail({ id }: { id: string }) {
  const t = useTranslations("cr");
  const tP = useTranslations("preview");
  const locale = useLocale();
  const tx = useText();
  const reward = useRewardLabel();
  const { creatorId } = useCreator();
  const { activities, collabs, applications, ready } = useDemo();
  const [open, setOpen] = useState(false);
  const [justApplied, setJustApplied] = useState(false);
  if (!ready) return null;
  const a = activities.find((x) => x.id === id && x.kind === "task");
  if (!a?.task) return <p className="py-16 text-center text-ink-muted">{tP("notFound")}</p>;
  const left = activityStats(a, collabs, applications).remainingSlots ?? 0;
  const applied = applications.some((x) => x.activityId === a.id && x.creatorId === creatorId);
  const closed = !a.task.recruiting || left === 0;

  return (
    <div className="-mx-4 -mt-5">
      <Link href="/creator/opportunities" className="mx-2 mt-2 inline-flex h-10 items-center gap-1 rounded-control px-2 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        {t("tabs.opportunities")}
      </Link>
      {justApplied && (
        <div className="px-4 pb-4">
          <Receipt
            play
            head={t("receipt.head")}
            sub={`${tx(currentStore.name)} · ${tx(a.title)}`}
            rows={[
              { label: t("receipt.reward"), value: reward(a.task.reward) },
              { label: t("apply.deadline"), value: formatDate(a.task.applyDeadline, locale) },
            ]}
            stamp={{ top: t("stamp.appliedTop"), main: t("stamp.applied") }}
            footer={t("apply.after")}
          />
        </div>
      )}
      <TaskPreview
        title={a.title}
        task={a.task}
        cover={a.coverImage}
        remaining={left}
        view="detail"
        frame={false}
        cta={
          <Button size="lg" className="w-full" variant={applied ? "outline" : "default"} disabled={applied || closed} onClick={() => setOpen(true)}>
            {applied ? t("opp.applied") : closed ? (a.task.recruiting ? tP("full") : tP("closed")) : t("action.apply")}
          </Button>
        }
      />
      <ApplySheet
        activity={a}
        open={open}
        onOpenChange={setOpen}
        onDone={() => {
          setOpen(false);
          setJustApplied(true);
          window.scrollTo({ top: 0, behavior: "smooth" });
          toast.success(t("toast.apply"));
        }}
      />
    </div>
  );
}
