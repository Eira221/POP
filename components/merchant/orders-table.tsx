"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/form-controls";
import { PlatformIcon } from "@/components/ai/platform-icon";
import { StageBadge } from "./stage-badge";
import { useRewardLabel } from "./reward";
import { DueText, OrderDrawer } from "./order-drawer";
import { ownerOf, useDemo } from "@/lib/demo/store";
import { STAGE_ORDER, deliverableOf, sortOrders } from "@/lib/demo/orders";
import { useText } from "@/lib/demo/text";
import { daysFromToday, getProfile } from "@/lib/mock/merchant";
import { creatorOf, creators } from "@/lib/mock/creators";
import { cn } from "@/lib/utils";
import type { Collaboration, CollabStage, Platform, RewardType } from "@/types";

type Updated = "all" | "3" | "7" | "30";

/**
 * The shared order table (layout draft §2). One row = one creator in one campaign or task.
 * Used on 订单管理, a campaign's 合作进度 and a task's 达人合作.
 */
export function OrdersTable({
  activityId,
  kind,
  stage: initialStage,
  openId,
  emptyAction,
}: {
  activityId?: string;
  kind?: "campaign" | "task";
  stage?: CollabStage | "all";
  openId?: string | null;
  emptyAction?: React.ReactNode;
}) {
  const t = useTranslations("orders");
  const tTax = useTranslations("taxonomy");
  const tLang = useTranslations("creator.lang");
  const tWiz = useTranslations("wiz");
  const locale = useLocale();
  const tx = useText();
  const reward = useRewardLabel();
  const { collabs, activities, ready } = useDemo();

  const [q, setQ] = useState("");
  const [act, setAct] = useState("all");
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [src, setSrc] = useState<Collaboration["source"] | "all">("all");
  const [fee, setFee] = useState<RewardType | "all">("all");
  const [updated, setUpdated] = useState<Updated>("all");
  const [stage, setStage] = useState<CollabStage | "all">(initialStage ?? "all");
  const [open, setOpen] = useState<string | null>(openId ?? null);

  useEffect(() => {
    if (initialStage) setStage(initialStage);
  }, [initialStage]);
  useEffect(() => {
    if (openId) setOpen(openId);
  }, [openId]);

  const actOf = useMemo(() => new Map(activities.map((a) => [a.id, a])), [activities]);
  const scope = collabs.filter((c) => {
    const a = actOf.get(c.activityId);
    if (activityId && c.activityId !== activityId) return false;
    if (kind && a?.kind !== kind) return false;
    return true;
  });

  // Every filter except status; status chips count against this set.
  const filtered = scope.filter((c) => {
    const cr = creators.find((x) => x.id === c.creatorId);
    const a = actOf.get(c.activityId);
    if (q.trim()) {
      const s = q.trim().toLowerCase().replace(/^@/, "");
      if (!cr || !(`${cr.name} ${cr.handle}`.toLowerCase().includes(s))) return false;
    }
    if (act !== "all" && c.activityId !== act) return false;
    if (platform !== "all" && deliverableOf(a).platform !== platform) return false;
    if (src !== "all" && c.source !== src) return false;
    if (fee !== "all" && c.fee.type !== fee) return false;
    if (updated !== "all" && -daysFromToday(c.updatedAt) > Number(updated)) return false;
    return true;
  });
  const rows = sortOrders(filtered.filter((c) => stage === "all" || c.stage === stage));
  const counts = STAGE_ORDER.map((s) => ({ s, n: filtered.filter((c) => c.stage === s).length })).filter((x) => x.n > 0 || x.s === stage);
  const activityOptions = activities.filter((a) => scope.some((c) => c.activityId === a.id));
  const filtersOn = q || act !== "all" || platform !== "all" || src !== "all" || fee !== "all" || updated !== "all" || stage !== "all";
  const clear = () => {
    setQ("");
    setAct("all");
    setPlatform("all");
    setSrc("all");
    setFee("all");
    setUpdated("all");
    setStage("all");
  };

  const nextText = (c: Collaboration) => {
    if (c.stage === "in_review") return t("next.in_review_v", { v: c.draftVersion });
    if (c.stage === "awaiting_visit" && tx(c.visitSlot)) return t("next.awaiting_visit_at", { slot: tx(c.visitSlot) });
    return t(`next.${c.stage}`);
  };

  if (!ready) return <div className="h-64 rounded-card border border-line bg-surface" aria-busy />;

  return (
    <div>
      {/* Filters: one search box and five selects in a single fixed-proportion row (优化2). */}
      <div
        className={cn(
          "grid grid-cols-2 gap-2 sm:grid-cols-3",
          activityId ? "lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]" : "lg:grid-cols-[minmax(0,1.6fr)_repeat(5,minmax(0,1fr))]",
        )}
      >
        <div className="relative col-span-2 sm:col-span-3 lg:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("filters.search")} aria-label={t("filters.search")} className="pl-9" />
        </div>
        {!activityId && (
          <Select value={act} onChange={(e) => setAct(e.target.value)} aria-label={t("filters.activity")} wrapperClassName="min-w-0">
            <option value="all">{t("filters.allActivities")}</option>
            {activityOptions.map((a) => (
              <option key={a.id} value={a.id}>
                {tx(a.title)}
              </option>
            ))}
          </Select>
        )}
        <Select value={platform} onChange={(e) => setPlatform(e.target.value as Platform | "all")} aria-label={t("filters.platform")} wrapperClassName="min-w-0">
          <option value="all">{t("filters.allPlatforms")}</option>
          {(["tiktok", "instagram", "youtube", "xiaohongshu"] as Platform[]).map((p) => (
            <option key={p} value={p}>
              {tTax(`platforms.${p}`)}
            </option>
          ))}
        </Select>
        <Select value={src} onChange={(e) => setSrc(e.target.value as Collaboration["source"] | "all")} aria-label={t("filters.source")} wrapperClassName="min-w-0">
          <option value="all">{t("filters.allSources")}</option>
          {(["invite", "application"] as const).map((s) => (
            <option key={s} value={s}>
              {t(`source.${s}`)}
            </option>
          ))}
        </Select>
        <Select value={fee} onChange={(e) => setFee(e.target.value as RewardType | "all")} aria-label={t("filters.fee")} wrapperClassName="min-w-0">
          <option value="all">{t("filters.allFees")}</option>
          {(["fixed", "creator_quote", "experience", "none"] as RewardType[]).map((f) => (
            <option key={f} value={f}>
              {tWiz(`rewardType.${f}`)}
            </option>
          ))}
        </Select>
        <Select value={updated} onChange={(e) => setUpdated(e.target.value as Updated)} aria-label={t("filters.updated")} wrapperClassName="min-w-0">
          <option value="all">{t("filters.anyTime")}</option>
          {(["3", "7", "30"] as const).map((n) => (
            <option key={n} value={n}>
              {t("filters.withinDays", { n })}
            </option>
          ))}
        </Select>
      </div>

      {/* Status chips */}
      <div role="radiogroup" aria-label={t("filters.status")} className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {[{ s: "all" as const, n: filtered.length }, ...counts].map(({ s, n }) => {
          const on = stage === s;
          const mine = s !== "all" && ownerOf(s) === "merchant";
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setStage(s)}
              className={cn(
                "inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors duration-fast",
                on ? "border-kopi bg-kopi text-white" : "border-line bg-surface text-ink-muted hover:border-ink-faint hover:text-ink",
              )}
            >
              {s === "all" ? t("filters.all") : t(`stageShort.${s}`)}
              <span className={cn("font-mono text-[11px] tabular-nums", on ? "text-white/80" : mine && n > 0 ? "font-semibold text-sambal-hover" : "text-ink-faint")}>{n}</span>
            </button>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <div className="mt-5 flex flex-col items-center gap-3 rounded-card border border-dashed border-line px-6 py-14 text-center">
          <p className="text-sm text-ink-muted">{scope.length === 0 ? t("empty.none") : t("empty.filtered")}</p>
          {scope.length === 0 ? emptyAction : filtersOn && (
            <Button size="sm" variant="ghost" onClick={clear}>
              {t("filters.clear")}
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="mt-4 hidden overflow-x-auto rounded-card border border-line bg-surface md:block">
            <table className="w-full min-w-[880px] text-sm">
              <thead className="border-b border-line text-left text-xs text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">{t("cols.creator")}</th>
                  <th scope="col" className="px-4 py-3 font-medium">{t("cols.activity")}</th>
                  <th scope="col" className="px-4 py-3 font-medium">{t("cols.stage")}</th>
                  <th scope="col" className="px-4 py-3 font-medium">{t("cols.platform")}</th>
                  <th scope="col" className="px-4 py-3 font-medium">{t("cols.reward")}</th>
                  <th scope="col" className="px-4 py-3 font-medium">{t("cols.next")}</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">{t("cols.open")}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((c) => {
                  const cr = creatorOf(c.creatorId);
                  const a = actOf.get(c.activityId);
                  const d = deliverableOf(a);
                  const mine = ownerOf(c.stage) === "merchant";
                  return (
                    <tr key={c.id} className="cursor-pointer transition-colors duration-fast hover:bg-surface-2/50" onClick={() => setOpen(c.id)}>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-3">
                          <img src={cr.avatar} alt="" className="size-9 shrink-0 rounded-full object-cover" />
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-ink">@{cr.handle}</span>
                            <span className="block truncate text-xs text-ink-faint">{cr.name}</span>
                          </span>
                        </span>
                      </td>
                      <td className="max-w-[200px] px-4 py-3">
                        <span className="block truncate text-ink">{a ? tx(a.title) : "—"}</span>
                        <span className="block text-xs text-ink-faint">{t(`source.${c.source}`)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <StageBadge stage={c.stage} />
                      </td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-1.5 text-ink">
                          <PlatformIcon platform={d.platform} className="size-3.5 text-ink-muted" />
                          {tTax(`platforms.${d.platform}`)}
                        </span>
                        <span className="block text-xs text-ink-faint">{getProfile(c.creatorId).languages.map((l) => tLang(l)).join(" · ")}</span>
                      </td>
                      <td className="max-w-[180px] px-4 py-3 text-ink">
                        <span className="line-clamp-2">{reward(c.fee)}</span>
                      </td>
                      <td className="max-w-[200px] px-4 py-3">
                        <span className={cn("block", mine ? "font-medium text-sambal-hover" : "text-ink")}>{nextText(c)}</span>
                        <DueText due={c.due} stage={c.stage} className="text-xs" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant={mine ? "outline" : "ghost"}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpen(c.id);
                          }}
                        >
                          {t("cols.open")}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="mt-4 flex flex-col gap-3 md:hidden">
            {rows.map((c) => {
              const cr = creatorOf(c.creatorId);
              const a = actOf.get(c.activityId);
              const d = deliverableOf(a);
              const mine = ownerOf(c.stage) === "merchant";
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => setOpen(c.id)} className="w-full rounded-card border border-line bg-surface p-4 text-left transition-colors duration-fast active:bg-surface-2">
                    <span className="flex items-start gap-3">
                      <img src={cr.avatar} alt="" className="size-10 shrink-0 rounded-full object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink">@{cr.handle}</span>
                        <span className="block truncate text-xs text-ink-muted">
                          {a ? tx(a.title) : ""} · {t(`source.${c.source}`)}
                        </span>
                      </span>
                      <StageBadge stage={c.stage} />
                    </span>
                    <span className="mt-3 flex items-center gap-1.5 text-xs text-ink-muted">
                      <PlatformIcon platform={d.platform} className="size-3.5" />
                      {tTax(`platforms.${d.platform}`)} · {reward(c.fee)}
                    </span>
                    <span className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3 text-sm">
                      <span className={cn("min-w-0 truncate", mine ? "font-medium text-sambal-hover" : "text-ink")}>{nextText(c)}</span>
                      <DueText due={c.due} stage={c.stage} className="shrink-0 text-xs" />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-ink-faint">{t("count", { n: rows.length, total: scope.length })}</p>
        </>
      )}

      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
