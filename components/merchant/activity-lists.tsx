"use client";

import { useState } from "react";
import { ChevronRight, Eye, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/form-controls";
import { TaskPreview } from "./task-preview";
import { useRewardLabel } from "./reward";
import { activityStats, useDemo } from "@/lib/demo/store";
import { formatDate, useText } from "@/lib/demo/text";
import { areaName, currentStore } from "@/lib/mock/merchant";
import { creatorOf, creators } from "@/lib/mock/creators";
import { cn } from "@/lib/utils";
import type { Activity, Application, Collaboration } from "@/types";

export function nextStepOf(activity: Activity, collabs: Collaboration[], applications: Application[]) {
  const mine = collabs.filter((c) => c.activityId === activity.id);
  const pendingApps = applications.filter((a) => a.activityId === activity.id && a.status === "pending").length;
  const count = (s: Collaboration["stage"]) => mine.filter((c) => c.stage === s).length;
  if (activity.status === "draft") return { key: "draft", params: { step: activity.draftStep ?? 1 }, mine: true };
  if (count("quoted")) return { key: "toQuote", params: { n: count("quoted") }, mine: true };
  if (count("in_review")) return { key: "toReview", params: { n: count("in_review") }, mine: true };
  if (count("awaiting_check")) return { key: "toCheck", params: { n: count("awaiting_check") }, mine: true };
  if (pendingApps) return { key: "toScreen", params: { n: pendingApps }, mine: true };
  if (activity.status === "ended") return { key: "ended", params: { n: count("done") }, mine: false };
  if (count("awaiting_reply")) return { key: "waitingReply", params: { n: count("awaiting_reply") }, mine: false };
  const working = mine.filter((c) => !["done", "declined", "cancelled"].includes(c.stage)).length;
  if (working) return { key: "creatorsWorking", params: { n: working }, mine: false };
  return { key: "noCollabs", params: {}, mine: false };
}

type CampaignFilter = "active" | "draft" | "ended";

/** 营销计划 list: campaigns only, by status (layout draft §2). */
export function CampaignList({ showCreate = false }: { showCreate?: boolean }) {
  const t = useTranslations("lists");
  const locale = useLocale();
  const tx = useText();
  const { activities, collabs, applications, ready } = useDemo();
  const [filter, setFilter] = useState<CampaignFilter>("active");
  const all = activities.filter((a) => a.kind === "campaign");
  const of = (f: CampaignFilter) => all.filter((a) => a.status === f);
  const list = of(filter);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={filter}
          onChange={setFilter}
          size="sm"
          options={(["active", "draft", "ended"] as CampaignFilter[]).map((f) => ({ value: f, label: t(`campaignFilters.${f}`), count: ready ? of(f).length : undefined }))}
        />
        {showCreate && (
          <Button asChild variant="outline" size="sm">
            <Link href="/app/campaigns/new">
              <Plus />
              {t("createCampaign")}
            </Link>
          </Button>
        )}
      </div>
      {list.length === 0 ? (
        <p className="mt-5 rounded-card border border-dashed border-line px-6 py-12 text-center text-sm text-ink-muted">{t("emptyCampaigns")}</p>
      ) : (
        <ul className="mt-5 flex flex-col gap-3">
          {list.map((a) => {
            const s = activityStats(a, collabs, applications);
            const next = nextStepOf(a, collabs, applications);
            const people = collabs.filter((c) => c.activityId === a.id).slice(0, 4);
            const href = a.status === "draft" ? `/app/campaigns/new?draft=${a.id}` : `/app/campaigns/${a.id}`;
            return (
              <li key={a.id}>
                <Link href={href} className="group flex items-center gap-4 rounded-card border border-line bg-surface p-4 transition-colors duration-fast hover:border-ink-faint md:p-5">
                  <img src={a.coverImage} alt="" className="hidden size-16 shrink-0 rounded-control object-cover sm:block" />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold text-ink">{tx(a.title)}</h3>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">
                      {formatDate(a.startDate, locale)} – {formatDate(a.endDate, locale)} · {t("campaignProgress", { target: a.targetCount ?? 0, invited: s.invited, confirmed: s.confirmed, published: s.published })}
                    </p>
                    <p className={cn("mt-1.5 text-sm sm:hidden", next.mine ? "font-medium text-sambal-hover" : "text-ink-muted")}>{t(`next.${next.key}`, next.params)}</p>
                  </div>
                  <div className="hidden -space-x-2 lg:flex">
                    {people.map((c) => {
                      const cr = creatorOf(c.creatorId);
                      return <img key={c.id} src={cr.avatar} alt="" className="size-8 rounded-full border-2 border-surface object-cover" />;
                    })}
                  </div>
                  <p className={cn("hidden w-[180px] shrink-0 text-right text-sm sm:block", next.mine ? "font-medium text-sambal-hover" : "text-ink-muted")}>{t(`next.${next.key}`, next.params)}</p>
                  <ChevronRight className="size-4 shrink-0 text-ink-faint transition-transform duration-fast group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

type TaskFilter = "recruiting" | "ended" | "draft";

function CountChip({ href, label, n }: { href: string; label: string; n: number }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors duration-fast",
        n > 0 ? "border-sambal/40 bg-sambal-soft text-sambal-hover hover:border-sambal" : "border-line bg-surface text-ink-muted hover:border-ink-faint",
      )}
    >
      {label}
      <span className="font-mono text-[11px] font-semibold tabular-nums">{n}</span>
    </Link>
  );
}

/** 我的任务 list: public tasks the merchant published (layout draft §4.1). */
export function TaskList({ showCreate = false }: { showCreate?: boolean }) {
  const t = useTranslations("lists");
  const locale = useLocale();
  const tx = useText();
  const reward = useRewardLabel();
  const { activities, collabs, applications, ready } = useDemo();
  const [filter, setFilter] = useState<TaskFilter>("recruiting");
  const [preview, setPreview] = useState<Activity | null>(null);
  const all = activities.filter((a) => a.kind === "task");
  const of = (f: TaskFilter) =>
    all.filter((a) =>
      f === "draft" ? a.status === "draft" : f === "recruiting" ? a.status === "active" && a.task?.recruiting : a.status !== "draft" && !(a.status === "active" && a.task?.recruiting),
    );
  const list = of(filter);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={filter}
          onChange={setFilter}
          size="sm"
          options={(["recruiting", "ended", "draft"] as TaskFilter[]).map((f) => ({ value: f, label: t(`taskFilters.${f}`), count: ready ? of(f).length : undefined }))}
        />
        {showCreate && (
          <Button asChild variant="outline" size="sm">
            <Link href="/app/tasks/new">
              <Plus />
              {t("publishTask")}
            </Link>
          </Button>
        )}
      </div>
      {list.length === 0 ? (
        <p className="mt-5 rounded-card border border-dashed border-line px-6 py-12 text-center text-sm text-ink-muted">{t("emptyTasks")}</p>
      ) : (
        <ul className="mt-5 flex flex-col gap-3">
          {list.map((a) => {
            const s = activityStats(a, collabs, applications);
            const task = a.task!;
            const base = `/app/tasks/${a.id}`;
            return (
              <li key={a.id} className="rounded-card border border-line bg-surface p-4 md:p-5">
                <div className="flex gap-4">
                  <img src={a.coverImage} alt="" className="size-16 shrink-0 rounded-control object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-1 md:flex-row md:items-baseline md:justify-between md:gap-4">
                      <h3 className="truncate font-semibold text-ink">{tx(a.title)}</h3>
                      <p className="shrink-0 text-sm text-ink">{reward(task.reward)}</p>
                    </div>
                    <div className="mt-1 flex flex-col gap-0.5 text-xs text-ink-muted md:flex-row md:justify-between md:gap-4">
                      <span className="truncate">
                        {areaName(task.area, locale)} · {tx(currentStore.name)}
                      </span>
                      <span className="shrink-0 font-mono tabular-nums">
                        {a.status === "draft"
                          ? t("taskDraftMeta", { slots: task.slots })
                          : t("taskMeta", { applied: s.applied, remaining: s.remainingSlots ?? 0, date: formatDate(task.applyDeadline, locale) })}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4 md:flex-row md:items-center md:justify-between">
                  {a.status === "draft" ? (
                    <p className="text-sm text-ink-muted">{t("draftHint")}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <CountChip href={`${base}?tab=applications`} label={t("chips.pendingApps")} n={s.pendingApps} />
                      <CountChip href={`${base}?tab=progress&stage=in_review`} label={t("chips.toReview")} n={s.toReview} />
                      <CountChip href={`${base}?tab=progress&stage=awaiting_check`} label={t("chips.toCheck")} n={s.toCheck} />
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setPreview(a)}>
                      <Eye />
                      {t("previewCreator")}
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link href={a.status === "draft" ? `/app/tasks/new?draft=${a.id}` : base}>{a.status === "draft" ? t("continueEdit") : t("viewTask")}</Link>
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent closeLabel={t("close")} className="max-w-[420px] bg-surface-2">
          <DialogHeader>
            <DialogTitle>{t("previewCreator")}</DialogTitle>
          </DialogHeader>
          {preview?.task && <TaskPreview title={preview.title} task={preview.task} cover={preview.coverImage} remaining={activityStats(preview, collabs, applications).remainingSlots} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
