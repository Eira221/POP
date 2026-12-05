"use client";

import { useEffect, useState } from "react";
import { Link2, Upload } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError, FieldHint, Label, Segmented, Textarea, ToggleChip } from "@/components/ui/form-controls";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useRewardLabel } from "@/components/merchant/reward";
import { Receipt } from "./receipt";
import { useCollabContext } from "./collab-card";
import { useCreator } from "./creator-shell";
import { useDemo } from "@/lib/demo/store";
import { deliverableOf } from "@/lib/demo/orders";
import { quoteSuggestion } from "@/lib/demo/creator";
import { formatDate, useText } from "@/lib/demo/text";
import { addDays, areaName, currentStore, getProfile, TODAY } from "@/lib/mock/merchant";
import { formatRM } from "@/lib/utils";
import type { Activity, Collaboration, Platform } from "@/types";

export type SheetKind = "accept" | "quote" | "decline" | "checkin" | "draft" | "publish";

function BottomSheet({
  open,
  onOpenChange,
  title,
  sub,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  sub?: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const t = useTranslations("cr");
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" closeLabel={t("close")} className="p-0">
        <div className="px-5 pb-4 pt-5 pr-14">
          <SheetTitle className="font-display text-xl text-ink">{title}</SheetTitle>
          {sub ? <SheetDescription className="mt-1 text-sm text-ink-muted">{sub}</SheetDescription> : <SheetDescription className="sr-only">{title}</SheetDescription>}
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        <div className="sticky bottom-0 flex gap-2 border-t border-line bg-surface p-4">{footer}</div>
      </SheetContent>
    </Sheet>
  );
}

/** Deadlines of an order, from the campaign brief or the task. */
export function deadlinesOf(a: Activity | undefined) {
  return { draftDue: a?.brief?.draftDue || a?.task?.draftDue || "", publishDue: a?.brief?.publishDue || a?.task?.publishDue || "", window: a?.brief?.publishWindow || "", mustShoot: a?.brief?.mustShoot || a?.task?.mustInclude || "" };
}

/** Receipt rows in the same order as the merchant drawer's terms. */
export function useTermRows(c: Collaboration) {
  const t = useTranslations("cr.receipt");
  const tx = useText();
  const tTax = useTranslations("taxonomy");
  const tFmt = useTranslations("orders.format");
  const locale = useLocale();
  const reward = useRewardLabel();
  const { activity } = useCollabContext(c);
  const d = deliverableOf(activity);
  const due = deadlinesOf(activity);
  const date = (x: string) => (x ? formatDate(x, locale) : "—");
  return [
    { label: t("reward"), value: c.stage === "quoted" || c.stage === "negotiating" ? formatRM(c.counterQuote ?? c.quote ?? 0) : reward(c.fee, { long: true }) },
    { label: t("visit"), value: (c.visitSlot ? tx(c.visitSlot) : "—") },
    { label: t("deliverable"), value: `${tTax(`platforms.${d.platform}`)} · ${tFmt(d.format)} × ${d.count}` },
    { label: t("draftDue"), value: date(due.draftDue) },
    { label: t("publishDue"), value: date(due.publishDue) },
    { label: t("updated"), value: date(c.updatedAt) },
  ];
}

/** All the creator's sheets for one order. `kind` picks which one is open. */
export function CollabSheets({ collab: c, kind, setKind, onDone }: { collab: Collaboration; kind: SheetKind | null; setKind: (k: SheetKind | null) => void; onDone: (k: SheetKind) => void }) {
  const t = useTranslations("cr");
  const tTax = useTranslations("taxonomy");
  const { updateCollab, sendMessage } = useDemo();
  const { activity, storeName, area } = useCollabContext(c);
  const rows = useTermRows(c);
  const profile = getProfile(c.creatorId);
  const d = deliverableOf(activity);
  const due = deadlinesOf(activity);
  const tx = useText();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<"upload" | "link">("upload");
  const [file, setFile] = useState("");
  const [link, setLink] = useState("");
  const [err, setErr] = useState(false);

  useEffect(() => {
    setNote("");
    setErr(false);
    setFile("");
    setLink("");
    if (kind === "quote") {
      // Start from the creator's own suggestion, kept inside the store's range; else the middle of it.
      const lo = c.fee.min ?? 0;
      const hi = c.fee.amount ?? 0;
      const s = quoteSuggestion(profile, hi)?.low;
      setAmount(String(s != null ? Math.min(hi || s, Math.max(lo, s)) : hi ? Math.round((lo + hi) / 2 / 50) * 50 : ""));
    }
  }, [kind, c.id, c.fee.amount, c.fee.min, profile]);

  const close = (o: boolean) => !o && setKind(null);
  const done = (k: SheetKind) => {
    setKind(null);
    onDone(k);
  };
  const sub = `${storeName} · ${area}`;
  const suggestion = quoteSuggestion(profile, c.fee.amount);
  // 优化3: quotes stay inside the store's min–max.
  const outOfRange = !!Number(amount) && ((c.fee.min != null && Number(amount) < c.fee.min) || (c.fee.amount != null && Number(amount) > c.fee.amount));
  const domain: Record<Platform, RegExp> = { tiktok: /tiktok\.com/i, instagram: /instagram\.com/i, xiaohongshu: /xiaohongshu\.com|xhslink\.com/i, youtube: /youtube\.com|youtu\.be/i };
  const reasons = ["time", "price", "direction", "far", "other"] as const;

  return (
    <>
      <BottomSheet
        open={kind === "accept"}
        onOpenChange={close}
        title={t("sheet.acceptTitle")}
        sub={sub}
        footer={
          <>
            <Button variant="ghost" className="flex-1" onClick={() => setKind("decline")}>
              {t("sheet.notNow")}
            </Button>
            <Button
              className="flex-[2]"
              onClick={() => {
                updateCollab(c.id, { type: "simulate_accept" });
                done("accept");
              }}
            >
              {t("action.accept")}
            </Button>
          </>
        }
      >
        <Receipt head={t("receipt.head")} no={c.id.toUpperCase()} sub={sub} rows={rows} />
        <p className="mt-4 text-sm text-ink-muted">{t("sheet.acceptNote")}</p>
      </BottomSheet>

      <BottomSheet
        open={kind === "quote"}
        onOpenChange={close}
        title={t("sheet.quoteTitle")}
        sub={sub}
        footer={
          <>
            <Button variant="ghost" className="flex-1" onClick={() => setKind("decline")}>
              {t("sheet.notNow")}
            </Button>
            <Button
              className="flex-[2]"
              disabled={!Number(amount) || outOfRange}
              onClick={() => {
                updateCollab(c.id, { type: "creator_quote", amount: Number(amount) });
                done("quote");
              }}
            >
              {t("action.quote")}
            </Button>
          </>
        }
      >
        <Label htmlFor="quote">{t("sheet.quoteLabel")}</Label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint">RM</span>
          <Input id="quote" inputMode="numeric" className="h-12 pl-11 text-lg font-semibold tabular-nums" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} />
        </div>
        {c.fee.amount ? (
          outOfRange ? (
            <p className="mt-1.5 text-xs text-danger">{t("sheet.outOfRange", { min: formatRM(c.fee.min ?? 0), max: formatRM(c.fee.amount) })}</p>
          ) : (
            <FieldHint>{t("sheet.cap", { min: formatRM(c.fee.min ?? 0), max: formatRM(c.fee.amount) })}</FieldHint>
          )
        ) : null}
        {/* 优化2: one quote per order. The store can confirm it or counter once; the creator can't re-quote. */}
        <p className="mt-2 text-xs text-ink-muted">{t("sheet.quoteOnce")}</p>
        {/* The only AI on the creator side: a range from the creator's own numbers, with the same stamp as the merchant side. */}
        {suggestion && <div className="mt-4 flex items-center gap-3 rounded-card border border-dashed border-sambal/50 bg-sambal-soft/40 p-3">
          <span className="grid size-11 shrink-0 -rotate-[10deg] place-items-center rounded-full border-2 border-sambal text-[10px] font-bold leading-tight text-sambal">AI</span>
          <div className="min-w-0 text-[13px]">
            <p className="font-semibold text-ink">{t("sheet.suggest", { low: formatRM(suggestion.low), high: formatRM(suggestion.high) })}</p>
            <p className="text-ink-muted">{t("sheet.suggestWhy", { plays: suggestion.median.toLocaleString("en-MY"), n: suggestion.visits })}</p>
          </div>
          <Button size="sm" variant="outline" className="ml-auto shrink-0" onClick={() => setAmount(String(suggestion.high))}>
            {t("sheet.use")}
          </Button>
        </div>}
      </BottomSheet>

      <BottomSheet
        open={kind === "decline"}
        onOpenChange={close}
        title={t("sheet.declineTitle")}
        sub={sub}
        footer={
          <>
            <Button variant="ghost" className="flex-1" onClick={() => setKind(c.fee.type === "creator_quote" ? "quote" : "accept")}>
              {t("sheet.back")}
            </Button>
            <Button
              variant="destructive"
              className="flex-[2]"
              disabled={!reason}
              onClick={() => {
                const text = [t(`sheet.reasons.${reason}`), note.trim()].filter(Boolean).join(" · ");
                updateCollab(c.id, { type: "simulate_decline", reason: text });
                done("decline");
              }}
            >
              {t("sheet.confirmDecline")}
            </Button>
          </>
        }
      >
        <p className="mb-2 text-sm text-ink">{t("sheet.why")}</p>
        <div className="flex flex-wrap gap-2">
          {reasons.map((r) => (
            <ToggleChip key={r} selected={reason === r} onClick={() => setReason(r)}>
              {t(`sheet.reasons.${r}`)}
            </ToggleChip>
          ))}
        </div>
        <Label htmlFor="decline-note" className="mt-4">
          {t("sheet.optionalNote")}
        </Label>
        <Textarea id="decline-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </BottomSheet>

      <BottomSheet
        open={kind === "checkin"}
        onOpenChange={close}
        title={t("sheet.checkinTitle")}
        sub={sub}
        footer={
          <>
            <Button variant="ghost" className="flex-1" onClick={() => setKind(null)}>
              {t("sheet.cancel")}
            </Button>
            <Button
              className="flex-[2]"
              onClick={() => {
                updateCollab(c.id, { type: "simulate_visit" });
                // A note here goes to the store as a private message.
                if (note.trim()) sendMessage(c.creatorId, "creator", note.trim());
                done("checkin");
              }}
            >
              {t("action.checkin")}
            </Button>
          </>
        }
      >
        <p className="rounded-control bg-surface-2 px-3 py-2.5 text-sm font-semibold text-ink">{(c.visitSlot ? tx(c.visitSlot) : "—")}</p>
        <p className="mt-3 text-sm text-ink-muted">{t("sheet.checkinNote")}</p>
        <Label htmlFor="checkin-note" className="mt-4">
          {t("sheet.toStore")}
        </Label>
        <Textarea id="checkin-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("sheet.toStorePlaceholder")} />
      </BottomSheet>

      <BottomSheet
        open={kind === "draft"}
        onOpenChange={close}
        title={t("sheet.draftTitle", { v: c.draftVersion + 1 })}
        sub={sub}
        footer={
          <>
            <Button variant="ghost" className="flex-1" onClick={() => setKind(null)}>
              {t("sheet.cancel")}
            </Button>
            <Button
              className="flex-[2]"
              disabled={mode === "upload" ? !file : !link.trim()}
              onClick={() => {
                updateCollab(c.id, { type: "simulate_draft" });
                done("draft");
              }}
            >
              {t("sheet.submitDraft", { v: c.draftVersion + 1 })}
            </Button>
          </>
        }
      >
        <Segmented<"upload" | "link">
          size="sm"
          value={mode}
          onChange={setMode}
          options={[
            { value: "upload", label: t("sheet.upload") },
            { value: "link", label: t("sheet.pasteLink") },
          ]}
        />
        {mode === "upload" ? (
          <label className="mt-3 flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line bg-surface p-4 text-center text-sm text-ink-muted transition-colors hover:border-ink-faint">
            <Upload className="size-5" aria-hidden />
            {file || t("sheet.pick")}
            <input type="file" accept="video/*,image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0]?.name ?? "")} />
          </label>
        ) : (
          <div className="mt-3">
            <Label htmlFor="draft-link">{t("sheet.draftLink")}</Label>
            <Input id="draft-link" inputMode="url" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} />
          </div>
        )}
        {c.stage === "revising" && c.revisionNote && (
          <div className="mt-4 rounded-control bg-warning/15 px-3 py-2.5 text-sm text-ink">
            <p className="text-xs font-semibold text-warning-text">{t("sheet.theyAsked")}</p>
            {tx(c.revisionNote)}
          </div>
        )}
        {due.mustShoot && (
          <div className="mt-4">
            <p className="text-xs font-semibold text-ink-muted">{t("sheet.mustShoot")}</p>
            <p className="mt-1 rounded-control border border-line bg-surface px-3 py-2.5 text-sm text-ink">{tx(due.mustShoot)}</p>
          </div>
        )}
      </BottomSheet>

      <BottomSheet
        open={kind === "publish"}
        onOpenChange={close}
        title={t("sheet.publishTitle")}
        sub={sub}
        footer={
          <>
            <Button variant="ghost" className="flex-1" onClick={() => setKind(null)}>
              {t("sheet.cancel")}
            </Button>
            <Button
              className="flex-[2]"
              disabled={!link.trim()}
              onClick={() => {
                if (!domain[d.platform].test(link)) return setErr(true);
                updateCollab(c.id, { type: "simulate_publish", url: link.trim() });
                done("publish");
              }}
            >
              {t("action.publish")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink">
          {t("sheet.platform")} <span className="font-semibold">{tTax(`platforms.${d.platform}`)}</span>
        </p>
        <Label htmlFor="post-link" className="mt-4">
          {t("sheet.postLink")}
        </Label>
        <div className="relative">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
          <Input
            id="post-link"
            inputMode="url"
            className="pl-9"
            aria-invalid={err}
            placeholder={d.platform === "tiktok" ? "https://www.tiktok.com/@…" : "https://"}
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              setErr(false);
            }}
          />
        </div>
        {err ? <FieldError>{t("sheet.wrongDomain", { platform: tTax(`platforms.${d.platform}`) })}</FieldError> : <FieldHint>{t("sheet.linkHint", { platform: tTax(`platforms.${d.platform}`) })}</FieldHint>}
        {due.window && <p className="mt-3 text-sm text-ink-muted">{t("sheet.window", { window: tx(due.window) })}</p>}
      </BottomSheet>
    </>
  );
}

/** 报名 sheet for a public task. */
export function ApplySheet({ activity, open, onOpenChange, onDone }: { activity: Activity; open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const t = useTranslations("cr");
  const locale = useLocale();
  const tx = useText();
  const reward = useRewardLabel();
  const tTax = useTranslations("taxonomy");
  const tFmt = useTranslations("orders.format");
  const { creatorApply } = useDemo();
  const [slot, setSlot] = useState("");
  const [note, setNote] = useState("");
  const { creatorId } = useCreator();
  const task = activity.task!;
  // Next Saturday / Sunday from the demo's today.
  const sat = addDays(TODAY, (6 - new Date(TODAY).getDay() + 7) % 7 || 7);
  const quick = [
    { key: "thisSat", date: sat },
    { key: "thisSun", date: addDays(sat, 1) },
    { key: "nextSat", date: addDays(sat, 7) },
  ] as const;

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("apply.title")}
      sub={`${tx(currentStore.name)} · ${areaName(task.area, locale)}`}
      footer={
        <>
          <Button variant="ghost" className="flex-1" onClick={() => onOpenChange(false)}>
            {t("sheet.cancel")}
          </Button>
          <Button
            className="flex-[2]"
            disabled={!slot.trim()}
            onClick={() => {
              creatorApply(activity.id, creatorId, note.trim(), slot.trim());
              onDone();
            }}
          >
            {t("apply.submit")}
          </Button>
        </>
      }
    >
      <p className="text-xs font-semibold text-ink-muted">{t("apply.storeTimes")}</p>
      <p className="mt-1 text-sm text-ink">{tx(task.visitTimes)}</p>
      <Label htmlFor="apply-slot" className="mt-4">
        {t("apply.when")}
      </Label>
      <Input id="apply-slot" value={slot} onChange={(e) => setSlot(e.target.value)} placeholder={t("apply.whenPlaceholder")} />
      <div className="mt-2 flex flex-wrap gap-2">
        {quick.map((q) => {
          const value = `${t(`apply.${q.key}`)} ${formatDate(q.date, locale)}`;
          return (
            <ToggleChip key={q.key} selected={slot === value} onClick={() => setSlot(value)}>
              {t(`apply.${q.key}`)}
            </ToggleChip>
          );
        })}
      </div>
      <Label htmlFor="apply-note" className="mt-4">
        {t("apply.note")}
      </Label>
      <Textarea id="apply-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("apply.notePlaceholder")} />
      <div className="mt-4">
        <Receipt
          head={t("receipt.head")}
          rows={[
            { label: t("receipt.reward"), value: reward(task.reward) },
            { label: t("receipt.deliverable"), value: `${tTax(`platforms.${task.platform}`)} · ${tFmt(task.format)} × ${task.count}` },
            { label: t("apply.deadline"), value: formatDate(task.applyDeadline, locale) },
          ]}
        />
      </div>
      <p className="mt-3 text-xs text-ink-muted">{t("apply.free")}</p>
    </BottomSheet>
  );
}
