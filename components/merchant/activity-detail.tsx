"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDays, Check, CheckCircle2, Copy, ExternalLink, MapPin, Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link, useRouter } from "@/i18n/routing";
import { PageHeader } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { PageTabs } from "@/components/ui/form-controls";
import { OrdersTable } from "./orders-table";
import { useRewardLabel } from "./reward";
import { CreatorDrawer } from "./creator-drawer";
import { StageBadge } from "./stage-badge";
import { Applications } from "./applications";
import { TaskPreview } from "./task-preview";
import { activityStats, useDemo } from "@/lib/demo/store";
import { formatDate, useText } from "@/lib/demo/text";
import { areaName, currentStore, getProfile } from "@/lib/mock/merchant";
import { creatorOf, creators } from "@/lib/mock/creators";
import { headlineKeywords } from "@/lib/domain/keywords";
import { cn, formatCompact } from "@/lib/utils";
import type { Activity, CollabStage } from "@/types";

type Tab = "brief" | "creators" | "info" | "applications" | "progress";

function Field({ label, value, wide }: { label: string; value?: React.ReactNode; wide?: boolean }) {
  return (
    <div className={cn(wide && "sm:col-span-2")}>
      <dt className="text-xs text-ink-faint">{label}</dt>
      <dd className="mt-1 whitespace-pre-line text-sm text-ink">{value || <span className="text-ink-faint">—</span>}</dd>
    </div>
  );
}

function BriefTab({ activity }: { activity: Activity }) {
  const t = useTranslations("detail");
  const tTax = useTranslations("taxonomy");
  const tFmt = useTranslations("orders.format");
  const tx = useText();
  const locale = useLocale();
  const reward = useRewardLabel();
  const b = activity.brief;
  if (!b) return null;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="rounded-card border border-line bg-surface p-5 md:p-6">
        <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">{t("briefInvite")}</h3>
        <dl className="mt-4 grid gap-5 sm:grid-cols-2">
          <Field label={t("f.experience")} value={tx(b.experience)} wide />
          <Field label={t("f.reward")} value={reward(b.reward)} />
          <Field label={t("f.deliverable")} value={`${tTax(`platforms.${b.deliverable.platform}`)} · ${tFmt(b.deliverable.format)} × ${b.deliverable.count}`} />
          <Field label={t("f.mustShoot")} value={tx(b.mustShoot)} wide />
          <Field label={t("f.address")} value={tx(b.address)} wide />
          <Field label={t("f.visit")} value={`${formatDate(b.visitFrom, locale)} – ${formatDate(b.visitTo, locale)} · ${tx(b.visitSlots)}`} wide />
          <Field label={t("f.draftDue")} value={formatDate(b.draftDue, locale)} />
          <Field label={t("f.publishDue")} value={formatDate(b.publishDue, locale)} />
        </dl>
        <h3 className="mt-8 border-t border-line pt-6 text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">{t("briefConfirmed")}</h3>
        <dl className="mt-4 grid gap-5 sm:grid-cols-2">
          <Field label={t("f.keyMessage")} value={tx(b.keyMessage)} />
          <Field label={t("f.avoid")} value={tx(b.avoid)} />
          <Field label={t("f.contact")} value={tx(b.contact)} />
          <Field label={t("f.privateFiles")} value={tx(b.privateFiles)} />
          <Field label={t("f.publishWindow")} value={tx(b.publishWindow)} />
          <Field label={t("f.freedom")} value={tx(b.freedom)} />
        </dl>
        <p className="mt-6 text-xs text-ink-faint">{t("briefVersionNote")}</p>
      </div>
      <aside className="flex flex-col gap-4">
        {!!activity.keywords?.length && (
          <div className="rounded-card border border-line bg-surface p-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">{t("keywords")}</h3>
            <div className="flex flex-wrap gap-1.5">
              {activity.keywords.map((k, i) => (
                <span key={i} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-ink">
                  {tx(k)}
                </span>
              ))}
            </div>
          </div>
        )}
        {!!activity.personas?.length && (
          <div className="rounded-card border border-line bg-surface p-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">{t("personas")}</h3>
            <ul className="flex flex-col gap-3">
              {activity.personas.map((p) => (
                <li key={p.id}>
                  <p className="text-sm font-medium text-ink">{tx(p.title)}</p>
                  <p className="text-xs text-ink-muted">{tx(p.description)}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}

function CreatorsTab({ activity }: { activity: Activity }) {
  const t = useTranslations("detail");
  const tCr = useTranslations("creator");
  const locale = useLocale();
  const tx = useText();
  const { collabs, sendInvites } = useDemo();
  const [drawer, setDrawer] = useState<string | null>(null);
  const invited = collabs.filter((c) => c.activityId === activity.id && c.source === "invite");
  const invitedIds = new Set(invited.map((c) => c.creatorId));
  const pending = (activity.candidates ?? []).filter((id) => !invitedIds.has(id));
  const [selected, setSelected] = useState<string[]>([]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-card border border-line bg-surface p-5">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3 className="font-semibold text-ink">
            {t("toInvite")} <span className="font-mono text-sm font-normal tabular-nums text-ink-faint">{pending.length}</span>
          </h3>
          <Button
            size="sm"
            disabled={!selected.length}
            onClick={() => {
              const n = sendInvites(activity.id, selected, activity.brief?.reward ?? { type: "fixed", amount: 600 }, activity.brief?.visitSlots);
              toast.success(t("toast.invitesSent", { n: n || selected.length }));
              setSelected([]);
            }}
          >
            <Send />
            {t("sendMore", { n: selected.length })}
          </Button>
        </div>
        <p className="mb-3 text-xs text-ink-muted">{t("toInviteHint")}</p>
        {pending.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-muted">{t("noCandidates")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {pending.map((id) => {
              const cr = creatorOf(id);
              const p = getProfile(id);
              const on = selected.includes(id);
              return (
                <li key={id} className="flex items-center gap-3 py-2.5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={cr.name}
                    onClick={() => setSelected(on ? selected.filter((x) => x !== id) : [...selected, id])}
                    className="grid size-8 shrink-0 place-items-center"
                  >
                    <span className={cn("grid size-5 place-items-center rounded-sm border", on ? "border-kopi bg-kopi text-white" : "border-ink-faint")}>{on && <Check className="size-3.5" />}</span>
                  </button>
                  <button type="button" onClick={() => setDrawer(id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <img src={cr.avatar} alt="" className="size-9 rounded-full object-cover" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink">@{cr.handle}</span>
                      <span className="block truncate text-xs text-ink-muted">
                        {p.homeArea ? areaName(p.homeArea, locale) : tCr("regionUnknown")} · {p.medianPlays != null ? t("median", { plays: formatCompact(p.medianPlays, locale) }) : headlineKeywords(p).map((k) => tx(k)).join(locale === "zh" ? "、" : ", ")}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section className="rounded-card border border-line bg-surface p-5">
        <h3 className="mb-3 font-semibold text-ink">
          {t("inviteRecords")} <span className="font-mono text-sm font-normal tabular-nums text-ink-faint">{invited.length}</span>
        </h3>
        <ul className="flex flex-col divide-y divide-line">
          {invited.map((c) => {
            const cr = creatorOf(c.creatorId);
            return (
              <li key={c.id} className="flex items-center gap-3 py-2.5">
                <img src={cr.avatar} alt="" className="size-9 rounded-full object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">@{cr.handle}</span>
                  <span className="font-mono text-xs text-ink-faint">{t("invitedOn", { date: formatDate(c.history[0]?.at ?? c.due, locale) })}</span>
                </span>
                <StageBadge stage={c.stage} />
              </li>
            );
          })}
        </ul>
      </section>
      <CreatorDrawer creatorId={drawer} onClose={() => setDrawer(null)} />
    </div>
  );
}

function TaskInfoTab({ activity }: { activity: Activity }) {
  const t = useTranslations("detail");
  const tx = useText();
  const tTax = useTranslations("taxonomy");
  const tFmt = useTranslations("orders.format");
  const locale = useLocale();
  const reward = useRewardLabel();
  const { collabs, applications } = useDemo();
  const task = activity.task!;
  const stats = activityStats(activity, collabs, applications);
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="rounded-card border border-line bg-surface p-5 md:p-6">
        <dl className="grid gap-5 sm:grid-cols-2">
          <Field label={t("f.experience")} value={tx(task.experience)} wide />
          <Field label={t("f.reward")} value={reward(task.reward, { long: true })} />
          <Field label={t("f.slots")} value={t("slotsValue", { total: task.slots, remaining: stats.remainingSlots ?? 0 })} />
          <Field label={t("f.visitTimes")} value={tx(task.visitTimes)} />
          <Field label={t("f.usageLimit")} value={tx(task.usageLimit)} />
          <Field label={t("f.publicAddress")} value={`${areaName(task.area, locale)} · ${tx(task.publicAddress)}`} wide />
          <Field label={t("f.deliverable")} value={`${tTax(`platforms.${task.platform}`)} · ${tFmt(task.format)} × ${task.count}`} />
          <Field label={t("f.creatorConditions")} value={tx(task.creatorConditions)} />
          <Field label={t("f.mustInclude")} value={tx(task.mustInclude)} wide />
          <Field label={t("f.applyDeadline")} value={formatDate(task.applyDeadline, locale)} />
          <Field label={t("f.draftDue")} value={formatDate(task.draftDue, locale)} />
          <Field label={t("f.publishDue")} value={formatDate(task.publishDue, locale)} />
          <Field label={t("f.version")} value={t("versionValue", { v: task.version })} />
        </dl>
      </div>
      <TaskPreview title={activity.title} task={task} cover={activity.coverImage} remaining={stats.remainingSlots} tabs />
    </div>
  );
}

export function ActivityDetail({ id }: { id: string }) {
  const t = useTranslations("detail");
  const tL = useTranslations("lists");
  const locale = useLocale();
  const tx = useText();
  const router = useRouter();
  const params = useSearchParams();
  const { activities, collabs, applications, setRecruiting, ready } = useDemo();
  const activity = activities.find((a) => a.id === id);
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) ?? (activity?.kind === "task" ? "applications" : "progress"));
  const [stage, setStage] = useState<CollabStage | undefined>((params.get("stage") as CollabStage) ?? undefined);

  if (!ready) return null;
  if (!activity) {
    return (
      <div className="mx-auto max-w-content px-4 py-24 text-center md:px-8">
        <p className="text-ink-muted">{t("notFound")}</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/app">{t("backToOrders")}</Link>
        </Button>
      </div>
    );
  }

  const isTask = activity.kind === "task";
  const base = isTask ? `/app/tasks/${id}` : `/app/campaigns/${id}`;
  const stats = activityStats(activity, collabs, applications);
  const tabs: { value: Tab; label: string; count?: number }[] = isTask
    ? [
        { value: "info", label: t("tabs.info") },
        { value: "applications", label: t("tabs.applications"), count: stats.pendingApps },
        { value: "progress", label: t("tabs.taskProgress"), count: stats.needsMe - stats.pendingApps },
      ]
    : [
        { value: "brief", label: t("tabs.brief") },
        { value: "creators", label: t("tabs.creators") },
        { value: "progress", label: t("tabs.progress"), count: stats.needsMe },
      ];
  const current = tabs.some((x) => x.value === tab) ? tab : "progress";
  const go = (v: Tab, s?: CollabStage) => {
    setTab(v);
    setStage(s);
    router.replace(`${base}?tab=${v}${s ? `&stage=${s}` : ""}`, { scroll: false });
  };

  const copyLink = () => {
    const url = `${window.location.origin}/${locale}/t/${id}`;
    navigator.clipboard?.writeText(url).catch(() => undefined);
    toast.success(t("toast.linkCopied"), { description: url });
  };

  return (
    <div className="mx-auto max-w-content px-4 pb-16 md:px-8">
      <PageHeader
        crumbs={isTask ? [{ label: tL("taskSquare"), href: "/app/tasks" }, { label: tL("myTasks"), href: "/app/tasks" }] : [{ label: tL("campaignsTitle"), href: "/app/campaigns" }]}
        title={tx(activity.title)}
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {tx(currentStore.name)} · {areaName(activity.task?.area ?? currentStore.area, locale)}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-3.5" aria-hidden />
              {formatDate(activity.startDate, locale)} – {formatDate(activity.endDate, locale)}
            </span>
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs">
              {isTask && activity.status === "active" && !activity.task?.recruiting ? t("recruitingClosed") : t(`status.${activity.status}`)}
            </span>
          </span>
        }
        actions={
          isTask && activity.task && activity.status === "active" ? (
            <>
              <Button variant="ghost" onClick={copyLink}>
                <Copy />
                {t("copyLink")}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setRecruiting(activity.id, !activity.task!.recruiting);
                  toast(activity.task!.recruiting ? t("toast.recruitingStopped") : t("toast.recruitingReopened"));
                }}
              >
                {activity.task.recruiting ? t("stopRecruiting") : t("reopenRecruiting")}
              </Button>
            </>
          ) : null
        }
      />

      {params.get("published") && (
        <div className="mb-6 flex flex-col gap-3 rounded-card border border-success/30 bg-success-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm text-ink">
            <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
            {t("publishedBanner")}
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={copyLink}>
              <Copy />
              {t("copyLink")}
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <a href={`/${locale}/t/${id}`} target="_blank" rel="noreferrer">
                {t("openPublic")}
                <ExternalLink />
              </a>
            </Button>
          </div>
        </div>
      )}

      {isTask ? (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { label: t("chips.pendingApps"), n: stats.pendingApps, onClick: () => go("applications") },
                { label: t("chips.toReview"), n: stats.toReview, onClick: () => go("progress", "in_review") },
                { label: t("chips.toCheck"), n: stats.toCheck, onClick: () => go("progress", "awaiting_check") },
              ] as const
            ).map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={c.onClick}
                className={cn(
                  "inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors duration-fast",
                  c.n > 0 ? "border-sambal/40 bg-sambal-soft text-sambal-hover hover:border-sambal" : "border-line bg-surface text-ink-muted hover:border-ink-faint",
                )}
              >
                {c.label}
                <span className="font-mono text-xs font-semibold tabular-nums">{c.n}</span>
              </button>
            ))}
          </div>
          <p className="font-mono text-sm tabular-nums text-ink-muted">{t("slotLine", { slots: activity.task?.slots ?? 0, confirmed: stats.confirmed, remaining: stats.remainingSlots ?? 0 })}</p>
        </div>
      ) : (
        <p className="mb-6 font-mono text-sm tabular-nums text-ink-muted">
          {t("campaignLine", { target: activity.targetCount ?? 0, invited: stats.invited, waiting: stats.awaitingReply, confirmed: stats.confirmed, published: stats.published })}
        </p>
      )}

      <PageTabs value={current} onChange={(v) => go(v)} options={tabs} />
      <div className="pt-6">
        {current === "brief" && <BriefTab activity={activity} />}
        {current === "creators" && <CreatorsTab activity={activity} />}
        {current === "info" && <TaskInfoTab activity={activity} />}
        {current === "applications" && <Applications activityId={activity.id} />}
        {current === "progress" && <OrdersTable activityId={activity.id} stage={stage ?? "all"} openId={params.get("order")} />}
      </div>
    </div>
  );
}
