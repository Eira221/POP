"use client";

import { useEffect, useState } from "react";
import { Check, ExternalLink, Link2, Play } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Textarea } from "@/components/ui/form-controls";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { StageBadge } from "./stage-badge";
import { useRewardLabel } from "./reward";
import { CreatorDrawer } from "./creator-drawer";
import { LIFECYCLE, ownerOf, useDemo, type CollabAction } from "@/lib/demo/store";
import { deliverableOf, lifecycleIndex } from "@/lib/demo/orders";
import { formatDate, useText } from "@/lib/demo/text";
import { daysFromToday } from "@/lib/mock/merchant";
import { creatorOf } from "@/lib/mock/creators";
import { cn, formatRM } from "@/lib/utils";
import type { Collaboration } from "@/types";

export function activityHref(a: { id: string; kind: "campaign" | "task" }) {
  return a.kind === "campaign" ? `/app/campaigns/${a.id}` : `/app/tasks/${a.id}`;
}

/** Due-date text with urgency colour. */
export function DueText({ due, stage, className }: { due: string; stage: Collaboration["stage"]; className?: string }) {
  const t = useTranslations("orders.due");
  const locale = useLocale();
  if (ownerOf(stage) === "none") return <span className={cn("text-ink-faint", className)}>—</span>;
  const d = daysFromToday(due);
  const label = d < 0 ? t("overdue", { n: -d }) : d === 0 ? t("today") : d === 1 ? t("tomorrow") : t("by", { date: formatDate(due, locale) });
  return <span className={cn(d < 0 ? "font-medium text-danger" : d <= 1 ? "font-medium text-warning-text" : "text-ink-muted", className)}>{label}</span>;
}

/** The shared lifecycle as a progress line. */
function Lifecycle({ stage }: { stage: Collaboration["stage"] }) {
  const t = useTranslations("orders.line");
  const at = lifecycleIndex(stage);
  const closed = stage === "declined" || stage === "cancelled";
  return (
    <ol className="grid grid-cols-7 gap-1" aria-label={t("label")}>
      {LIFECYCLE.map((s, i) => {
        const done = !closed && (i < at || stage === "done");
        const current = !closed && i === at && stage !== "done";
        return (
          <li key={s} className="flex flex-col items-center gap-1.5 text-center" aria-current={current ? "step" : undefined}>
            <span className="relative flex w-full items-center justify-center">
              {i > 0 && <span className={cn("absolute right-1/2 top-1/2 h-0.5 w-full -translate-y-1/2", done || current ? "bg-kopi" : "bg-line")} aria-hidden />}
              <span
                className={cn(
                  "relative grid size-5 place-items-center rounded-full border-2",
                  done ? "border-kopi bg-kopi text-white" : current ? "border-sambal bg-surface" : "border-line bg-surface",
                )}
              >
                {done && <Check className="size-3" strokeWidth={3} aria-hidden />}
                {current && <span className="size-2 rounded-full bg-sambal" aria-hidden />}
              </span>
            </span>
            <span className={cn("text-[11px] leading-tight", current ? "font-semibold text-ink" : done ? "text-ink-muted" : "text-ink-faint")}>{t(s)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** One line on the order slip: label, dotted leader, value. */
function SlipRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-end gap-2 py-1">
      <dt className="shrink-0 text-ink-muted">{label}</dt>
      <span className="leader" aria-hidden />
      <dd className="max-w-[62%] text-right text-ink">{value}</dd>
    </div>
  );
}

/** Order detail: progress, terms, the next action, and history. Opened from every order table. */
export function OrderDrawer({ orderId, onClose }: { orderId: string | null; onClose: () => void }) {
  const t = useTranslations("orders");
  const tTax = useTranslations("taxonomy");
  const tSrc = useTranslations("orders.source");
  const tEv = useTranslations("events");
  const locale = useLocale();
  const tx = useText();
  const reward = useRewardLabel();
  const { collabs, activities, updateCollab } = useDemo();
  const c = collabs.find((x) => x.id === orderId);
  const activity = activities.find((a) => a.id === c?.activityId);
  const creator = c ? creatorOf(c.creatorId) : undefined;
  const [mode, setMode] = useState<"idle" | "changes" | "counter" | "cancel">("idle");
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const [profile, setProfile] = useState<string | null>(null);

  useEffect(() => {
    setMode("idle");
    setNote("");
    setAmount("");
  }, [orderId, c?.stage]);

  const act = (action: CollabAction, msg: string) => {
    if (!c) return;
    updateCollab(c.id, action);
    toast.success(msg, { description: `@${creator?.handle}` });
  };

  const d = deliverableOf(activity);
  const owner = c ? ownerOf(c.stage) : "none";

  const nextPanel = () => {
    if (!c) return null;
    switch (c.stage) {
      case "awaiting_reply":
        return (
          <>
            <p className="text-sm text-ink">{t("next.awaiting_reply")}</p>
            {c.source === "application" && c.visitSlot && <p className="mt-1 text-xs text-ink-muted">{t("drawer.proposedTime", { time: tx(c.visitSlot) })}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => act({ type: "simulate_accept" }, t("toast.accepted"))}>
                {t("sim.accept")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => act({ type: "simulate_decline" }, t("toast.declined"))}>
                {t("sim.decline")}
              </Button>
            </div>
          </>
        );
      case "quoted":
        return (
          <>
            <p className="font-mono text-2xl font-medium tabular-nums text-ink">{formatRM(c.quote ?? 0)}</p>
            <p className="mt-1 text-sm text-ink-muted">
              {t("drawer.quoteLine")}
              {c.fee.amount ? ` · ${t("drawer.budgetLine", { min: formatRM(c.fee.min ?? 0), max: formatRM(c.fee.amount) })}` : ""}
            </p>
            {mode === "counter" ? (
              <div className="mt-4">
                <Label htmlFor="counter">{t("drawer.counterAmount")}</Label>
                <div className="flex gap-2">
                  <div className="relative w-40">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint">RM</span>
                    <Input id="counter" inputMode="numeric" className="pl-10 font-mono" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} autoFocus />
                  </div>
                  <Button disabled={!Number(amount)} onClick={() => act({ type: "counter_quote", amount: Number(amount) }, t("toast.counterSent"))}>
                    {t("drawer.sendCounter")}
                  </Button>
                  <Button variant="ghost" onClick={() => setMode("idle")}>
                    {t("drawer.back")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => act({ type: "confirm_quote" }, t("toast.quoteConfirmed"))}>{t("drawer.confirmQuote")}</Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setAmount(String(Math.max(c.fee.min ?? 0, Math.min(c.fee.amount ?? c.quote ?? 0, Math.round(((c.quote ?? 0) * 0.9) / 10) * 10))));
                    setMode("counter");
                  }}
                >
                  {t("drawer.counter")}
                </Button>
              </div>
            )}
          </>
        );
      case "negotiating":
        return (
          <>
            <p className="text-sm text-ink">{t("drawer.negotiatingLine", { amount: formatRM(c.counterQuote ?? 0), quote: formatRM(c.quote ?? 0) })}</p>
            <div className="mt-4">
              <Button size="sm" variant="outline" onClick={() => act({ type: "simulate_accept_counter" }, t("toast.counterAccepted"))}>
                {t("sim.acceptCounter")}
              </Button>
            </div>
          </>
        );
      case "awaiting_visit":
        return (
          <>
            <p className="text-sm text-ink">{t("drawer.visitLine", { slot: (c.visitSlot ? tx(c.visitSlot) : "—") })}</p>
            <div className="mt-4">
              <Button size="sm" variant="outline" onClick={() => act({ type: "simulate_visit" }, t("toast.visited"))}>
                {t("sim.visit")}
              </Button>
            </div>
          </>
        );
      case "awaiting_draft":
      case "revising":
        return (
          <>
            <p className="text-sm text-ink">{t(`next.${c.stage}`)}</p>
            {c.stage === "revising" && c.revisionNote && <p className="mt-2 rounded-control bg-surface-2 px-3 py-2 text-xs text-ink-muted">{t("drawer.yourNote", { note: tx(c.revisionNote) })}</p>}
            <div className="mt-4">
              <Button size="sm" variant="outline" onClick={() => act({ type: "simulate_draft" }, t("toast.draft"))}>
                {t("sim.draft")}
              </Button>
            </div>
          </>
        );
      case "in_review":
        return (
          <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
            <div className="relative overflow-hidden rounded-control bg-surface-2">
              {c.draftImage ? (
                <img src={c.draftImage} alt={t("drawer.draftAlt", { v: c.draftVersion })} className="aspect-[9/14] w-full object-cover" />
              ) : (
                // Library bloggers have no sample works, so a simulated draft has no picture.
                <div role="img" aria-label={t("drawer.draftAlt", { v: c.draftVersion })} className="aspect-[9/14] w-full bg-gradient-to-b from-surface-2 to-line" />
              )}
              <span className="absolute inset-0 m-auto grid size-10 place-items-center rounded-full bg-white/90 text-ink">
                <Play className="ml-0.5 size-4 fill-current" aria-hidden />
              </span>
              <span className="absolute left-2 top-2 rounded-sm bg-kopi px-1.5 py-0.5 font-mono text-[11px] text-white">v{c.draftVersion}</span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">{t("drawer.checklist")}</p>
              <ul className="mt-2 flex flex-col gap-1.5 text-sm text-ink">
                {(["c1", "c2", "c3", "c4"] as const).map((k) => (
                  <li key={k} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                    {t(`checks.${k}`)}
                  </li>
                ))}
              </ul>
              {mode === "changes" ? (
                <div className="mt-4">
                  <Label htmlFor="note">{t("drawer.changesLabel")}</Label>
                  <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("drawer.changesPlaceholder")} autoFocus />
                  <div className="mt-2 flex gap-2">
                    <Button disabled={!note.trim()} onClick={() => act({ type: "request_changes", note: note.trim() }, t("toast.changes"))}>
                      {t("drawer.sendChanges")}
                    </Button>
                    <Button variant="ghost" onClick={() => setMode("idle")}>
                      {t("drawer.back")}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button onClick={() => act({ type: "approve" }, t("toast.approved"))}>{t("drawer.approve")}</Button>
                  <Button variant="outline" onClick={() => setMode("changes")}>
                    {t("drawer.requestChanges")}
                  </Button>
                </div>
              )}
            </div>
          </div>
        );
      case "awaiting_publish":
        return (
          <>
            <p className="text-sm text-ink">{t("next.awaiting_publish")}</p>
            <div className="mt-4">
              <Button size="sm" variant="outline" onClick={() => act({ type: "simulate_publish" }, t("toast.linkIn"))}>
                {t("sim.publish")}
              </Button>
            </div>
          </>
        );
      case "awaiting_check":
        return (
          <>
            <a
              href={c.postUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 break-all rounded-control border border-line bg-surface px-3 py-2.5 font-mono text-xs text-ink transition-colors hover:border-ink-faint"
            >
              <Link2 className="size-4 shrink-0" aria-hidden />
              {c.postUrl}
            </a>
            <ul className="mt-3 flex flex-col gap-1.5 text-sm text-ink-muted">
              {(["l1", "l2", "l3"] as const).map((k) => (
                <li key={k} className="flex gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden />
                  {t(`linkChecks.${k}`)}
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => act({ type: "accept_link" }, t("toast.linkAccepted"))}>{t("drawer.acceptLink")}</Button>
              <Button variant="outline" onClick={() => act({ type: "reject_link", note: t("drawer.linkProblem") }, t("toast.linkRejected"))}>
                {t("drawer.rejectLink")}
              </Button>
            </div>
          </>
        );
      case "done":
        return (
          <>
            <p className="text-sm text-ink">{t("next.done")}</p>
            {c.postUrl && (
              <Button asChild size="sm" variant="outline" className="mt-4">
                <a href={c.postUrl} target="_blank" rel="noreferrer">
                  {t("drawer.viewPost")}
                  <ExternalLink />
                </a>
              </Button>
            )}
          </>
        );
      case "declined":
        return <p className="text-sm text-ink-muted">{t("next.declined")}</p>;
      case "cancelled":
        return <p className="text-sm text-ink-muted">{t("drawer.cancelledLine", { reason: (c.cancelReason ? tx(c.cancelReason) : "—") })}</p>;
    }
  };

  return (
    <Sheet open={!!c} onOpenChange={(o) => !o && onClose()}>
      <SheetContent closeLabel={t("drawer.close")} className="max-w-[600px]">
        {c && creator && (
          <>
            <div className="border-b border-line bg-surface px-5 pb-5 pt-6 pr-14 md:px-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-faint">{t("drawer.orderNo", { id: c.id.toUpperCase() })}</p>
              <div className="mt-3 flex items-center gap-3">
                <img src={creator.avatar} alt="" className="size-12 rounded-full object-cover" />
                <div className="min-w-0 flex-1">
                  <SheetTitle className="text-h3 font-semibold text-ink">@{creator.handle}</SheetTitle>
                  <SheetDescription className="truncate text-sm text-ink-muted">
                    {activity ? (
                      <Link href={activityHref(activity)} className="underline-offset-4 hover:text-ink hover:underline">
                        {tx(activity.title)}
                      </Link>
                    ) : null}
                    {" · "}
                    {tSrc(c.source)}
                  </SheetDescription>
                </div>
                <StageBadge stage={c.stage} />
              </div>
              <div className="mt-6">
                <Lifecycle stage={c.stage} />
              </div>
            </div>

            <div className="flex flex-col gap-6 p-5 md:p-6">
              <section className="rounded-card border border-line bg-surface p-4 md:p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className={cn("text-sm font-semibold", owner === "merchant" ? "text-sambal-hover" : "text-ink")}>
                    {owner === "merchant" ? t("drawer.nextMine") : owner === "creator" ? t("drawer.nextCreator") : t("drawer.nextClosed")}
                  </h3>
                  {owner !== "none" && <DueText due={c.due} stage={c.stage} className="text-xs" />}
                </div>
                {nextPanel()}
                {owner === "creator" && (
                  <p className="mt-4 border-t border-line pt-3 text-xs text-ink-faint">
                    {t("drawer.simHint")}{" "}
                    <button
                      type="button"
                      className="font-medium text-ink-muted underline underline-offset-4 hover:text-ink"
                      onClick={() => {
                        updateCollab(c.id, { type: "remind" });
                        toast(t("toast.reminded", { handle: creator.handle }));
                      }}
                    >
                      {t("drawer.remind")}
                    </button>
                  </p>
                )}
              </section>

              {/* The agreed terms, printed like an order slip. */}
              <section className="receipt-shadow">
                <div className="receipt-paper px-5 font-mono text-[13px]">
                  <p className="text-center text-[11px] uppercase tracking-[0.2em] text-ink-faint">{t("drawer.terms")}</p>
                  <div className="rule-dashed my-3" />
                  <dl>
                    <SlipRow label={t("drawer.reward")} value={reward(c.fee, { long: true })} />
                    <SlipRow label={t("drawer.visitSlot")} value={(c.visitSlot ? tx(c.visitSlot) : "—")} />
                    <SlipRow label={t("drawer.deliverable")} value={`${tTax(`platforms.${d.platform}`)} · ${t(`format.${d.format}`)} × ${d.count}`} />
                    {activity?.brief && <SlipRow label={t("drawer.publishDue")} value={formatDate(activity.brief.publishDue, locale)} />}
                    {activity?.task && <SlipRow label={t("drawer.publishDue")} value={formatDate(activity.task.publishDue, locale)} />}
                    <SlipRow label={t("drawer.updated")} value={formatDate(c.updatedAt, locale)} />
                  </dl>
                  <div className="rule-dashed my-3" />
                  <button type="button" onClick={() => setProfile(c.creatorId)} className="w-full text-center text-xs text-ink-muted underline-offset-4 hover:text-ink hover:underline">
                    {t("drawer.viewProfile")}
                  </button>
                </div>
              </section>

              <section>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">{t("drawer.history")}</h3>
                <ol className="flex flex-col gap-2 border-l border-line pl-4">
                  {[...c.history].reverse().map((h, i) => (
                    <li key={i} className="relative text-sm text-ink">
                      <span className={cn("absolute -left-[21px] top-2 size-2 rounded-full border-2 border-canvas", i === 0 ? "bg-sambal" : "bg-ink-faint")} aria-hidden />
                      {tEv(h.key, Object.fromEntries(Object.entries(h.params ?? {}).map(([k, v]) => [k, typeof v === "string" ? tx(v) : v])))}
                      <span className="ml-2 font-mono text-xs text-ink-faint">{formatDate(h.at, locale)}</span>
                    </li>
                  ))}
                </ol>
              </section>

              {owner !== "none" && (
                <section className="border-t border-line pt-4">
                  {mode === "cancel" ? (
                    <div>
                      <Label htmlFor="cancel-reason">{t("drawer.cancelReason")}</Label>
                      <Input id="cancel-reason" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("drawer.cancelPlaceholder")} autoFocus />
                      <div className="mt-2 flex gap-2">
                        <Button variant="destructive" disabled={!note.trim()} onClick={() => act({ type: "cancel", reason: note.trim() }, t("toast.cancelled"))}>
                          {t("drawer.confirmCancel")}
                        </Button>
                        <Button variant="ghost" onClick={() => setMode("idle")}>
                          {t("drawer.back")}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => { setNote(""); setMode("cancel"); }} className="text-sm text-ink-muted underline-offset-4 hover:text-danger hover:underline">
                      {t("drawer.cancel")}
                    </button>
                  )}
                </section>
              )}
            </div>
            <CreatorDrawer creatorId={profile} onClose={() => setProfile(null)} />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
