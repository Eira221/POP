"use client";

import { useState } from "react";
import { CalendarClock, Gift, Lock, MapPin, Users, Video } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Segmented } from "@/components/ui/form-controls";
import { useRewardLabel } from "./reward";
import { areaName, currentStore } from "@/lib/mock/merchant";
import { formatDate, useText } from "@/lib/demo/text";
import { cn } from "@/lib/utils";
import type { TaskInfo, Text } from "@/types";

type View = "card" | "detail";

/** What a creator sees for a task: the list card, or the full detail page (layout draft §4.3). */
export function TaskPreview({
  title,
  task,
  cover,
  remaining,
  tabs = false,
  view: fixed,
  frame = true,
  cta,
}: {
  title: Text;
  task: TaskInfo;
  cover: string;
  remaining?: number;
  /** Show 任务卡／详情 tabs above the phone. */
  tabs?: boolean;
  view?: View;
  frame?: boolean;
  /** A real apply button (creator side). Without it the bar is a static picture of the button. */
  cta?: React.ReactNode;
}) {
  const t = useTranslations("preview");
  const tTax = useTranslations("taxonomy");
  const tFmt = useTranslations("orders.format");
  const tx = useText();
  const locale = useLocale();
  const reward = useRewardLabel();
  const [own, setOwn] = useState<View>("card");
  const view = fixed ?? own;
  const left = remaining ?? task.slots;
  const name = tx(title) || t("untitled");
  const place = `${areaName(task.area, locale)} · ${tx(currentStore.name)}`;
  const deliver = t("deliverValue", { count: task.count, platform: tTax(`platforms.${task.platform}`), format: tFmt(task.format) });
  const date = (d: string) => (d ? formatDate(d, locale) : "—");
  const closed = !task.recruiting || left === 0;

  const card = (
    <div className="p-3">
      <article className="overflow-hidden rounded-control border border-line bg-surface">
        <div className="relative">
          <img src={cover} alt="" className="aspect-[16/10] w-full object-cover" />
          <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-kopi/70 to-transparent" aria-hidden />
          <p className="absolute bottom-2 left-3 right-3 truncate text-xs font-medium text-white">{place}</p>
        </div>
        <div className="p-3.5">
          <h3 className="font-display text-xl leading-tight text-ink">{name}</h3>
          <p className="mt-2 inline-flex rounded-sm bg-sambal-soft px-2 py-1 text-[13px] font-semibold text-sambal-hover">{reward(task.reward, { long: true })}</p>
          <p className="mt-2 text-[13px] text-ink">{deliver}</p>
          <p className="mt-1 font-mono text-[11px] text-ink-muted">
            {[task.visitTimes || "—", t("left", { n: left }), t("deadline", { date: date(task.applyDeadline) })].join(" · ")}
          </p>
          <span className="mt-3 flex h-9 items-center justify-center rounded-control border border-kopi/80 text-[13px] font-semibold text-kopi">{t("view")}</span>
        </div>
      </article>
      <p className="mt-3 text-center text-[11px] text-ink-faint">{t("cardHint")}</p>
    </div>
  );

  const rows = [
    { icon: MapPin, label: t("store"), value: `${place}${task.publicAddress ? ` · ${tx(task.publicAddress)}` : ""}` },
    { icon: Gift, label: t("reward"), value: reward(task.reward, { long: true }) },
    { icon: Video, label: t("deliverable"), value: deliver },
    { icon: CalendarClock, label: t("time"), value: tx(task.visitTimes) || "—" },
    { icon: Users, label: t("slots"), value: t("slotsValue", { n: left, total: task.slots }) },
  ];
  const detail = (
    <div>
      <img src={cover} alt="" className="aspect-[4/3] w-full object-cover" />
      <div className="p-4">
        <p className="font-mono text-[11px] text-ink-faint">{t("deadline", { date: date(task.applyDeadline) })}</p>
        <h3 className="mt-1 font-display text-[22px] leading-tight text-ink">{name}</h3>
        {task.experience && <p className="mt-1.5 text-sm text-ink-muted">{tx(task.experience)}</p>}
        <dl className="mt-4 flex flex-col gap-2.5">
          {rows.map((r) => (
            <div key={r.label} className="flex items-start gap-2.5 text-[13px]">
              <r.icon className="mt-0.5 size-4 shrink-0 text-ink-faint" strokeWidth={1.75} aria-hidden />
              <dt className="sr-only">{r.label}</dt>
              <dd className="text-ink">{r.value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex flex-col gap-3 border-t border-dashed border-line pt-4 text-[13px]">
          {task.usageLimit && <Block label={t("limits")} value={tx(task.usageLimit)} />}
          {task.mustInclude && <Block label={t("mustInclude")} value={tx(task.mustInclude)} />}
          {task.creatorConditions && <Block label={t("conditions")} value={tx(task.creatorConditions)} />}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">{t("dates")}</p>
            <dl className="mt-1 grid grid-cols-3 gap-2 font-mono text-[12px]">
              {(
                [
                  ["apply", task.applyDeadline],
                  ["draft", task.draftDue],
                  ["publish", task.publishDue],
                ] as const
              ).map(([k, d]) => (
                <div key={k} className="rounded-sm bg-surface-2 px-2 py-1.5">
                  <dt className="text-[10px] text-ink-faint">{t(`due.${k}`)}</dt>
                  <dd className="text-ink">{date(d)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <p className="mt-4 flex items-center gap-1.5 rounded-control bg-surface-2 px-3 py-2 text-[11px] text-ink-muted">
          <Lock className="size-3" aria-hidden />
          {t("privateNote")}
        </p>
      </div>
      <div className="sticky bottom-0 border-t border-line bg-surface p-3">
        {cta ?? <span className={cn("flex h-10 items-center justify-center rounded-control text-sm font-semibold", closed ? "bg-surface-2 text-ink-faint" : "bg-sambal text-white")}>
          {!task.recruiting ? t("closed") : left === 0 ? t("full") : t("apply")}
        </span>}
      </div>
    </div>
  );

  const body = view === "card" ? card : detail;

  return (
    <div className="w-full">
      {tabs && !fixed && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-xs text-ink-muted">{t("creatorView")}</p>
          <Segmented<View>
            size="sm"
            value={own}
            onChange={setOwn}
            options={[
              { value: "card", label: t("tabCard") },
              { value: "detail", label: t("tabDetail") },
            ]}
          />
        </div>
      )}
      {frame ? (
        <div className="mx-auto w-full max-w-[340px] rounded-[32px] bg-kopi p-2 shadow-float">
          <div className="no-scrollbar max-h-[640px] overflow-y-auto rounded-[24px] bg-canvas" aria-label={t("creatorView")}>
            {body}
          </div>
        </div>
      ) : (
        body
      )}
    </div>
  );
}

function Block({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">{label}</p>
      <p className="mt-1 text-ink">{value}</p>
    </div>
  );
}
