"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, UserPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldHint, Label, Segmented } from "@/components/ui/form-controls";
import { PlatformIcon } from "@/components/ai/platform-icon";
import { CreatorDrawer } from "./creator-drawer";
import { OrderDrawer } from "./order-drawer";
import { useRewardLabel } from "./reward";
import { remainingSlots, useDemo } from "@/lib/demo/store";
import { formatDate, useText } from "@/lib/demo/text";
import { fulfilmentRate, getProfile } from "@/lib/mock/merchant";
import { creatorOf, creators } from "@/lib/mock/creators";
import { headlineKeywords } from "@/lib/domain/keywords";
import { cn, formatCompact } from "@/lib/utils";
import type { Application } from "@/types";

type Filter = "pending" | "invited" | "all";

const STATUS_TONE: Record<Application["status"], string> = {
  pending: "text-sambal-hover",
  invited: "text-warning-text",
  accepted: "text-success",
  rejected: "text-ink-faint",
};

/** Applications for one task, as a list plus the current applicant (layout draft §4.4). */
export function Applications({ activityId }: { activityId: string }) {
  const t = useTranslations("apps");
  const tTax = useTranslations("taxonomy");
  const tFmt = useTranslations("orders.format");
  const locale = useLocale();
  const tx = useText();
  const reward = useRewardLabel();
  const { applications, activities, collabs, acceptApplication, inviteApplication, rejectApplication, simulateApplication, updateCollab } = useDemo();
  const activity = activities.find((a) => a.id === activityId)!;
  const task = activity.task!;
  const [filter, setFilter] = useState<Filter>("pending");
  const [selected, setSelected] = useState<string | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [profile, setProfile] = useState<string | null>(null);
  const [order, setOrder] = useState<string | null>(null);
  const [invite, setInvite] = useState<Application | null>(null);
  const [time, setTime] = useState("");

  const all = applications.filter((a) => a.activityId === activityId);
  const of = (f: Filter) => (f === "all" ? all : all.filter((a) => a.status === f));
  const list = of(filter);
  const current = all.find((a) => a.id === selected) ?? list[0];
  const left = remainingSlots(activity, collabs) ?? 0;
  const handle = (a: Application) => `@${creators.find((c) => c.id === a.creatorId)?.handle}`;

  useEffect(() => {
    if (selected && !list.some((a) => a.id === selected)) setSelected(list[0]?.id ?? null);
  }, [filter]); // eslint-disable-line react-hooks/exhaustive-deps

  // When the last application leaves the current filter, show 全部 so the result stays on screen.
  const keepInView = (id: string) => {
    setSelected(id);
    if (filter !== "all" && list.length <= 1) setFilter("all");
  };

  const pick = (id: string) => {
    setSelected(id);
    setMobileDetail(true);
  };

  const detail = (a: Application) => {
    const cr = creatorOf(a.creatorId);
    const p = getProfile(a.creatorId);
    const rate = fulfilmentRate(p);
    const linked = collabs.find((c) => c.id === a.collabId);
    return (
      <div className="rounded-card border border-line bg-surface">
        <div className="flex items-start gap-4 border-b border-line p-5">
          <img src={cr.avatar} alt="" className="size-14 rounded-full object-cover" />
          <div className="min-w-0 flex-1">
            <h3 className="text-h3 font-semibold text-ink">{cr.name}</h3>
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-muted">
              @{cr.handle}
              {cr.platforms.map((pl) => (
                <PlatformIcon key={pl} platform={pl} className="size-3.5" />
              ))}
            </p>
            <button type="button" onClick={() => setProfile(cr.id)} className="mt-1 text-sm font-medium text-kopi underline-offset-4 hover:underline">
              {t("viewProfile")}
            </button>
          </div>
          <span className={cn("shrink-0 text-xs font-semibold", STATUS_TONE[a.status])}>{t(`status.${a.status}`)}</span>
        </div>

        {p.recentWorks.length > 0 ? (
          <div className="grid grid-cols-3 gap-2 p-5 pb-0">
            {p.recentWorks.slice(0, 3).map((w) => (
              <img key={w.id} src={w.image} alt="" className="aspect-[3/4] w-full rounded-sm object-cover" />
            ))}
          </div>
        ) : (
          <p className="flex flex-wrap gap-1.5 px-5 pt-5">
            {headlineKeywords(p, 5).map((k) => (
              <span key={k} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-ink">{tx(k)}</span>
            ))}
          </p>
        )}
        <dl className="grid grid-cols-3 gap-2 px-5 pt-3 text-center">
          <div className="rounded-control bg-surface-2 px-2 py-2">
            <dt className="text-[11px] text-ink-faint">{t("median")}</dt>
            <dd className="font-mono text-sm font-medium tabular-nums text-ink">{p.medianPlays != null ? formatCompact(p.medianPlays, locale) : "—"}</dd>
          </div>
          <div className="rounded-control bg-surface-2 px-2 py-2">
            <dt className="text-[11px] text-ink-faint">{t("fulfilment")}</dt>
            <dd className="font-mono text-sm font-medium tabular-nums text-ink">{p.fulfilment ? `${p.fulfilment.done}/${p.fulfilment.due}` : "—"}</dd>
          </div>
          <div className="rounded-control bg-surface-2 px-2 py-2">
            <dt className="text-[11px] text-ink-faint">{t("rate")}</dt>
            <dd className="font-mono text-sm font-medium tabular-nums text-ink">{rate !== undefined ? `${Math.round(rate * 100)}%` : "—"}</dd>
          </div>
        </dl>

        <div className="p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">{t("note")}</p>
          <p className="mt-1.5 text-sm text-ink">“{tx(a.note)}”</p>
          <dl className="mt-4 divide-y divide-line rounded-control border border-line text-sm">
            <div className="flex justify-between gap-4 px-3 py-2">
              <dt className="text-ink-muted">{t("slot")}</dt>
              <dd className="text-right text-ink">{tx(a.slot)}</dd>
            </div>
            <div className="flex justify-between gap-4 px-3 py-2">
              <dt className="text-ink-muted">{t("acceptedReward")}</dt>
              <dd className="text-right text-ink">{reward(task.reward, { long: true })}</dd>
            </div>
            <div className="flex justify-between gap-4 px-3 py-2">
              <dt className="text-ink-muted">{t("deliverable")}</dt>
              <dd className="text-right text-ink">{t("deliverableValue", { count: task.count, platform: tTax(`platforms.${task.platform}`), format: tFmt(task.format) })}</dd>
            </div>
            <div className="flex justify-between gap-4 px-3 py-2">
              <dt className="text-ink-muted">{t("terms")}</dt>
              <dd className="text-right text-ink">
                {t("termsValue", { v: a.termsVersion, date: formatDate(a.createdAt, locale) })}
                {a.termsVersion !== task.version && <span className="block text-xs text-warning-text">{t("termsOld", { v: task.version })}</span>}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col gap-2 border-t border-line p-4 sm:flex-row sm:items-center sm:justify-end">
          {a.status === "pending" && (
            <>
              {left === 0 && <p className="mr-auto text-xs font-medium text-warning-text">{t("full")}</p>}
              <Button
                variant="ghost"
                className="text-ink-muted"
                onClick={() => {
                  rejectApplication(a.id);
                  toast(t("toast.rejected"), { description: handle(a) });
                  keepInView(a.id);
                }}
              >
                {t("reject")}
              </Button>
              <Button
                variant="outline"
                disabled={left === 0}
                onClick={() => {
                  setInvite(a);
                  setTime(tx(a.slot));
                }}
              >
                {t("invite")}
              </Button>
              <Button
                disabled={left === 0}
                onClick={() => {
                  acceptApplication(a.id);
                  toast.success(t("toast.accepted"), { description: t("toast.acceptedHint", { handle: handle(a) }) });
                  keepInView(a.id);
                }}
              >
                {t("accept")}
              </Button>
            </>
          )}
          {a.status === "invited" && linked && (
            <>
              <p className="mr-auto text-xs text-warning-text">{t("invitedLine", { time: a.invite?.time ?? "—" })}</p>
              {linked.stage === "awaiting_reply" && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    updateCollab(linked.id, { type: "simulate_accept" });
                    toast.success(t("toast.inviteAccepted"), { description: handle(a) });
                    keepInView(a.id);
                  }}
                >
                  {t("simAccept")}
                </Button>
              )}
              <Button variant="outline" onClick={() => setOrder(linked.id)}>
                {t("openOrder")}
              </Button>
            </>
          )}
          {a.status === "accepted" && linked && (
            <>
              <p className="mr-auto text-xs text-success">{t("acceptedLine")}</p>
              <Button variant="outline" onClick={() => setOrder(linked.id)}>
                {t("openOrder")}
              </Button>
            </>
          )}
          {a.status === "rejected" && <p className="text-xs text-ink-faint">{t("rejectedLine")}</p>}
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          size="sm"
          value={filter}
          onChange={setFilter}
          options={(["pending", "invited", "all"] as Filter[]).map((f) => ({ value: f, label: t(`filters.${f}`), count: of(f).length }))}
        />
        <Button
          variant="outline"
          size="sm"
          disabled={!task.recruiting}
          onClick={() => {
            const app = simulateApplication(activityId);
            if (app) {
              toast(t("toast.newOne"), { description: handle(app) });
              setFilter("pending");
              setSelected(app.id);
            } else toast(t("toast.poolEmpty"));
          }}
        >
          <UserPlus />
          {t("simulate")}
        </Button>
      </div>

      {list.length === 0 ? (
        <p className="mt-5 rounded-card border border-dashed border-line px-6 py-12 text-center text-sm text-ink-muted">{t("empty")}</p>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <ul className={cn("flex flex-col divide-y divide-line self-start overflow-hidden rounded-card border border-line bg-surface", mobileDetail && "hidden lg:flex")}>
            {list.map((a) => {
              const cr = creatorOf(a.creatorId);
              const on = current?.id === a.id;
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    aria-current={on || undefined}
                    onClick={() => pick(a.id)}
                    className={cn("flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-fast", on ? "bg-surface-2" : "hover:bg-surface-2/60")}
                  >
                    <img src={cr.avatar} alt="" className="size-10 shrink-0 rounded-full object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">@{cr.handle}</span>
                      <span className="flex items-center gap-1.5 truncate text-xs text-ink-muted">
                        <PlatformIcon platform={cr.platforms[0]} className="size-3" />
                        {tTax(`platforms.${cr.platforms[0]}`)} · {tx(a.slot)}
                      </span>
                    </span>
                    <span className={cn("shrink-0 text-xs font-medium", STATUS_TONE[a.status])}>{t(`status.${a.status}`)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {current && (
            <div className={cn(!mobileDetail && "hidden lg:block")}>
              <button type="button" onClick={() => setMobileDetail(false)} className="mb-3 inline-flex min-h-9 items-center gap-1.5 text-sm text-ink-muted lg:hidden">
                <ArrowLeft className="size-4" aria-hidden />
                {t("backToList")}
              </button>
              {detail(current)}
            </div>
          )}
        </div>
      )}

      <Dialog open={!!invite} onOpenChange={(o) => !o && setInvite(null)}>
        <DialogContent closeLabel={t("close")}>
          <DialogHeader>
            <DialogTitle>{t("inviteTitle", { handle: invite ? handle(invite) : "" })}</DialogTitle>
            <DialogDescription>{t("inviteHint")}</DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="invite-time">{t("inviteTime")}</Label>
            <Input id="invite-time" value={time} onChange={(e) => setTime(e.target.value)} placeholder={t("inviteTimePlaceholder")} />
            <FieldHint>{t("inviteTimeHint", { slot: invite ? tx(invite.slot) : "" })}</FieldHint>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setInvite(null)}>
              {t("cancel")}
            </Button>
            <Button
              disabled={!time.trim()}
              onClick={() => {
                if (!invite) return;
                inviteApplication(invite.id, time.trim());
                toast.success(t("toast.inviteSent"), { description: t("toast.inviteSentHint") });
                // Follow the application to the 已邀约 list, so its next step stays in view.
                setSelected(invite.id);
                setFilter("invited");
                setInvite(null);
              }}
            >
              {t("sendInvite")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CreatorDrawer creatorId={profile} onClose={() => setProfile(null)} />
      <OrderDrawer orderId={order} onClose={() => setOrder(null)} />
    </div>
  );
}
