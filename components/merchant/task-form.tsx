"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, ClipboardList, Eye, ListChecks, Loader2, MapPin, MessageSquareText, Send, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link, useRouter } from "@/i18n/routing";
import { PageHeader } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldError, FieldHint, Label, Select, Textarea } from "@/components/ui/form-controls";
import { TaskPreview } from "./task-preview";
import { useRewardLabel } from "./reward";
import { useDemo } from "@/lib/demo/store";
import { formatDate, useText } from "@/lib/demo/text";
import {
  COVERS,
  REQUIRED,
  SAMPLES,
  draftFromTask,
  emptyTaskDraft,
  missingOf,
  parseTaskText,
  taskFromDraft,
  validateDraft,
  type RequiredKey,
  type TaskDraft,
} from "@/lib/demo/task-agent";
import { parseTaskRemote } from "@/lib/client/ai";
import { TODAY, addDays, areaName, areas, currentStore, unsplash } from "@/lib/mock/merchant";
import { cn } from "@/lib/utils";
import type { ContentFormat, Platform } from "@/types";

type Mode = "entry" | "steps" | "form";
type Errors = Partial<Record<keyof TaskDraft, string>>;
interface Msg {
  from: "me" | "agent";
  text: string;
}

const STEP_FIELDS: (keyof TaskDraft)[][] = [
  ["title", "experience"],
  ["rewardItem", "amount", "noneAck", "visitTimes", "slots"],
  ["count", "applyDeadline", "draftDue", "publishDue"],
];
const FIELD_OF: Record<RequiredKey, keyof TaskDraft> = {
  title: "title",
  experience: "experience",
  reward: "rewardItem",
  visitTimes: "visitTimes",
  slots: "slots",
  deliverable: "count",
  applyDeadline: "applyDeadline",
  draftDue: "draftDue",
  publishDue: "publishDue",
};

interface FieldProps {
  d: TaskDraft;
  set: (patch: Partial<TaskDraft>) => void;
  err: Errors;
}

function useErr() {
  const t = useTranslations("taskForm.errors");
  return (e?: string) => (e ? t(e) : undefined);
}

/** 任务信息: title, store, public address, cover, experience. */
function InfoFields({ d, set, err }: FieldProps) {
  const t = useTranslations("taskForm");
  const tx = useText();
  const locale = useLocale();
  const msg = useErr();
  return (
    <div className="grid gap-5">
      <div>
        <Label htmlFor="f-title">{t("f.title")}</Label>
        <Input id="f-title" value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder={t("f.titlePlaceholder")} aria-invalid={!!err.title} />
        <FieldError>{msg(err.title)}</FieldError>
      </div>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div>
          <Label htmlFor="f-area">{t("f.area")}</Label>
          <Select id="f-area" value={d.area} onChange={(e) => set({ area: e.target.value })}>
            {areas
              .filter((a) => a.city === currentStore.city)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {areaName(a.id, locale)}
                </option>
              ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="f-addr">{t("f.publicAddress")}</Label>
          <Input id="f-addr" value={d.publicAddress} onChange={(e) => set({ publicAddress: e.target.value })} />
        </div>
      </div>
      <p className="-mt-3 flex items-start gap-1.5 text-xs text-ink-muted">
        <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {t("f.storeHint", { store: tx(currentStore.name) })}
      </p>
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink">{t("f.cover")}</legend>
        <div className="flex gap-2">
          {COVERS.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={d.cover === c}
              aria-label={t("f.coverPick")}
              onClick={() => set({ cover: c })}
              className={cn("relative size-16 overflow-hidden rounded-control border-2 transition-colors duration-fast", d.cover === c ? "border-sambal" : "border-transparent hover:border-line")}
            >
              <img src={unsplash(c)} alt="" className="size-full object-cover" />
              {d.cover === c && (
                <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-sambal text-white">
                  <Check className="size-3" strokeWidth={3} aria-hidden />
                </span>
              )}
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <Label htmlFor="f-experience">{t("f.experience")}</Label>
        <Textarea id="f-experience" rows={2} className="min-h-[72px]" value={d.experience} onChange={(e) => set({ experience: e.target.value })} placeholder={t("f.experiencePlaceholder")} aria-invalid={!!err.experience} />
        <FieldError>{msg(err.experience)}</FieldError>
      </div>
    </div>
  );
}

/** 合作条件: reward type and its fields, visit times, spots. */
function RewardFields({ d, set, err }: FieldProps) {
  const t = useTranslations("taskForm");
  const msg = useErr();
  const types: TaskDraft["rewardType"][] = ["none", "experience", "fixed"];
  return (
    <div className="grid gap-5">
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink">{t("f.rewardType")}</legend>
        <div role="radiogroup" aria-label={t("f.rewardType")} className="grid gap-2 sm:grid-cols-3">
          {types.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={d.rewardType === r}
              onClick={() => set({ rewardType: r })}
              className={cn(
                "rounded-control border p-3 text-left transition-colors duration-fast",
                d.rewardType === r ? "border-kopi bg-kopi text-white" : "border-line bg-surface hover:border-ink-faint",
              )}
            >
              <span className="block text-sm font-semibold">{t(`rewards.${r}`)}</span>
              <span className={cn("mt-0.5 block text-xs", d.rewardType === r ? "text-kopi-muted" : "text-ink-muted")}>{t(`rewards.${r}_desc`)}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {d.rewardType === "none" && (
        <label className={cn("flex cursor-pointer items-start gap-3 rounded-control border p-3 text-sm", err.noneAck ? "border-danger" : "border-line bg-surface-2")}>
          <input type="checkbox" checked={d.noneAck} onChange={(e) => set({ noneAck: e.target.checked })} className="mt-0.5 size-4 accent-[oklch(var(--accent))]" />
          <span>
            <span className="block font-medium text-ink">{t("f.noneAck")}</span>
            <span className="block text-xs text-ink-muted">{t("f.noneAckHint")}</span>
            <FieldError>{msg(err.noneAck)}</FieldError>
          </span>
        </label>
      )}
      {d.rewardType === "experience" && (
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="f-item">{t("f.rewardItem")}</Label>
            <Input id="f-item" value={d.rewardItem} onChange={(e) => set({ rewardItem: e.target.value })} placeholder={t("f.rewardItemPlaceholder")} aria-invalid={!!err.rewardItem} />
            <FieldError>{msg(err.rewardItem)}</FieldError>
          </div>
          <div>
            <Label htmlFor="f-detail">{t("f.rewardDetail")}</Label>
            <Input id="f-detail" value={d.rewardDetail} onChange={(e) => set({ rewardDetail: e.target.value })} placeholder={t("f.rewardDetailPlaceholder")} />
          </div>
        </div>
      )}
      {d.rewardType === "fixed" && (
        <div className="max-w-xs">
          <Label htmlFor="f-amount">{t("f.amount")}</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-faint">RM</span>
            <Input id="f-amount" inputMode="numeric" className="pl-11 font-mono" value={d.amount} onChange={(e) => set({ amount: e.target.value.replace(/[^\d]/g, "") })} aria-invalid={!!err.amount} />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-faint">{t("f.perCreator")}</span>
          </div>
          <FieldError>{msg(err.amount)}</FieldError>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div>
          <Label htmlFor="f-visit">{t("f.visitTimes")}</Label>
          <Input id="f-visit" value={d.visitTimes} onChange={(e) => set({ visitTimes: e.target.value })} placeholder={t("f.visitTimesPlaceholder")} aria-invalid={!!err.visitTimes} />
          <FieldError>{msg(err.visitTimes)}</FieldError>
        </div>
        <div>
          <Label htmlFor="f-slots">{t("f.slots")}</Label>
          <Input id="f-slots" type="number" min={1} max={50} className="font-mono" value={d.slots} onChange={(e) => set({ slots: e.target.value })} aria-invalid={!!err.slots} />
          <FieldError>{msg(err.slots)}</FieldError>
        </div>
      </div>
      <div>
        <Label htmlFor="f-limit">{t("f.usageLimit")}</Label>
        <Input id="f-limit" value={d.usageLimit} onChange={(e) => set({ usageLimit: e.target.value })} placeholder={t("f.usageLimitPlaceholder")} />
        <FieldHint>{t("f.optional")}</FieldHint>
      </div>
    </div>
  );
}

/** 交付与时间: platform, format, count, must-include, conditions, three deadlines. */
function DeliveryFields({ d, set, err }: FieldProps) {
  const t = useTranslations("taskForm");
  const tTax = useTranslations("taxonomy");
  const tFmt = useTranslations("orders.format");
  const msg = useErr();
  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-[1fr_1fr_120px]">
        <div>
          <Label htmlFor="f-platform">{t("f.platform")}</Label>
          <Select id="f-platform" value={d.platform} onChange={(e) => set({ platform: e.target.value as Platform })}>
            {(["tiktok", "instagram", "youtube", "xiaohongshu"] as Platform[]).map((p) => (
              <option key={p} value={p}>
                {tTax(`platforms.${p}`)}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="f-format">{t("f.format")}</Label>
          <Select id="f-format" value={d.format} onChange={(e) => set({ format: e.target.value as ContentFormat })}>
            {(["short_video", "photo_post"] as ContentFormat[]).map((f) => (
              <option key={f} value={f}>
                {tFmt(f)}
              </option>
            ))}
          </Select>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <Label htmlFor="f-count">{t("f.count")}</Label>
          <Input id="f-count" type="number" min={1} max={10} className="font-mono" value={d.count} onChange={(e) => set({ count: e.target.value })} aria-invalid={!!err.count} />
          <FieldError>{msg(err.count)}</FieldError>
        </div>
      </div>
      <div>
        <Label htmlFor="f-must">{t("f.mustInclude")}</Label>
        <Textarea id="f-must" rows={2} className="min-h-[64px]" value={d.mustInclude} onChange={(e) => set({ mustInclude: e.target.value })} placeholder={t("f.mustIncludePlaceholder")} />
      </div>
      <div>
        <Label htmlFor="f-cond">{t("f.creatorConditions")}</Label>
        <Input id="f-cond" value={d.creatorConditions} onChange={(e) => set({ creatorConditions: e.target.value })} placeholder={t("f.creatorConditionsPlaceholder")} />
        <FieldHint>{t("f.optional")}</FieldHint>
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        {(["applyDeadline", "draftDue", "publishDue"] as const).map((k) => (
          <div key={k}>
            <Label htmlFor={`f-${k}`}>{t(`f.${k}`)}</Label>
            <Input id={`f-${k}`} type="date" min={TODAY} className="font-mono" value={d[k]} onChange={(e) => set({ [k]: e.target.value })} aria-invalid={!!err[k]} />
            <FieldError>{msg(err[k])}</FieldError>
          </div>
        ))}
      </div>
    </div>
  );
}

/** What the agent has understood so far, printed as an order slip. */
function AgentSlip({ d, touched }: { d: TaskDraft; touched: boolean }) {
  const t = useTranslations("taskForm");
  const tTax = useTranslations("taxonomy");
  const tFmt = useTranslations("orders.format");
  const locale = useLocale();
  const reward = useRewardLabel();
  const missing = missingOf(d);
  const value = (k: RequiredKey) => {
    if (missing.includes(k)) return null;
    switch (k) {
      case "reward":
        return reward(taskFromDraft(d, true).reward);
      case "deliverable":
        return t("deliverValue", { count: d.count, platform: tTax(`platforms.${d.platform}`), format: tFmt(d.format) });
      case "slots":
        return t("slotsValue", { n: d.slots });
      case "applyDeadline":
      case "draftDue":
      case "publishDue":
        return formatDate(d[k], locale);
      default:
        return d[k];
    }
  };
  return (
    <div className="receipt-shadow">
      <div className="receipt-paper px-5 font-mono text-[13px]">
        <p className="text-center text-[11px] uppercase tracking-[0.2em] text-ink-faint">{t("slip.title")}</p>
        <p className="mt-1 text-center text-xs text-ink-muted">{t("slip.store", { store: currentStore.name instanceof Object ? (locale === "zh" ? currentStore.name.zh : currentStore.name.en) : currentStore.name })}</p>
        <div className="rule-dashed my-3" />
        <dl>
          {REQUIRED.map((k) => {
            const v = value(k);
            return (
              <div key={k} className="flex items-end gap-2 py-1">
                <dt className={cn("shrink-0", v ? "text-ink-muted" : "text-ink-faint")}>{t(`items.${k}`)}</dt>
                <span className="leader" aria-hidden />
                <dd className={cn("max-w-[60%] text-right", v ? "text-ink" : touched ? "font-semibold text-sambal-hover" : "text-ink-faint")}>{v ?? t("slip.missing")}</dd>
              </div>
            );
          })}
        </dl>
        <div className="rule-dashed my-3" />
        <p className="flex justify-between text-xs">
          <span className="text-ink-muted">{t("slip.filled")}</span>
          <span className="font-semibold tabular-nums text-ink">
            {REQUIRED.length - missing.length}/{REQUIRED.length}
          </span>
        </p>
      </div>
    </div>
  );
}

/** 发布任务: chat with the agent or fill in steps, then one shared recruitment form (layout draft §4.2). */
export function TaskForm() {
  const t = useTranslations("taskForm");
  const tL = useTranslations("lists");
  const locale = useLocale();
  const tx = useText();
  const router = useRouter();
  const params = useSearchParams();
  const { activities, upsertActivity } = useDemo();
  const [mode, setMode] = useState<Mode>("entry");
  const [step, setStep] = useState(0);
  const [d, setD] = useState<TaskDraft>(emptyTaskDraft);
  const [showErr, setShowErr] = useState(false);
  const [stepErr, setStepErr] = useState<Errors>({});
  const [confirm, setConfirm] = useState(false);
  const [mobilePreview, setMobilePreview] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sampleIdx, setSampleIdx] = useState(0);
  const [source, setSource] = useState<"agent" | "steps" | "draft" | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const chatEnd = useRef<HTMLDivElement>(null);

  // Continue a saved draft.
  useEffect(() => {
    const id = params.get("draft");
    const a = id ? activities.find((x) => x.id === id && x.kind === "task") : undefined;
    if (a?.task) {
      setD(draftFromTask(tx(a.title), a.task, a.coverImage));
      setDraftId(a.id);
      setSource("draft");
      setMode("form");
    }
  }, [params.get("draft"), activities.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages.length]);

  const set = (patch: Partial<TaskDraft>) => setD((x) => ({ ...x, ...patch }));
  const errors = validateDraft(d);
  const formErr: Errors = showErr ? errors : {};
  const missing = missingOf(d);
  const samples = SAMPLES[locale === "zh" ? "zh" : "en"];

  const [thinking, setThinking] = useState(false);
  // The agent: Qwen reads the message against the form so far (rules fill anything it leaves out);
  // if the server can't be reached, the rules run here alone.
  const send = async () => {
    const text = input.trim();
    if (!text || thinking) return;
    const before = missingOf(d);
    setMessages((m) => [...m, { from: "me", text }]);
    setInput("");
    setThinking(true);
    let found: Partial<TaskDraft>;
    let ask: string | undefined;
    try {
      const r = await parseTaskRemote(text, d, before, locale);
      found = r.patch;
      ask = r.ask;
    } catch {
      found = parseTaskText(text);
    }
    setThinking(false);
    const next = { ...d, ...found };
    const after = missingOf(next);
    const got = before.filter((k) => !after.includes(k));
    const label = (k: RequiredKey) => t(`items.${k}`);
    const sep = locale === "zh" ? "、" : ", ";
    const base =
      got.length === 0
        ? t("agent.nothing", { missing: after.map(label).join(sep) })
        : after.length
          ? t("agent.partial", { got: got.map(label).join(sep), missing: after.map(label).join(sep) })
          : t("agent.complete", { got: got.map(label).join(sep) });
    // The model's follow-up question, when it has one and something is still missing.
    const reply = ask && after.length ? `${base}\n${ask}` : base;
    setD(next);
    setMessages((m) => [...m, { from: "agent", text: reply }]);
  };

  const toForm = (from: "agent" | "steps") => {
    setSource(from);
    setMode("form");
    window.scrollTo({ top: 0 });
  };

  const save = (status: "active" | "draft") => {
    const id = draftId ?? `act-${Math.random().toString(36).slice(2, 9)}`;
    upsertActivity({
      id,
      kind: "task",
      title: d.title || t("untitled"),
      storeId: currentStore.id,
      status,
      startDate: TODAY,
      endDate: d.publishDue || addDays(TODAY, 14),
      createdAt: TODAY,
      coverImage: unsplash(d.cover),
      task: taskFromDraft(d, status === "active"),
    });
    return id;
  };

  const tryPublish = () => {
    setShowErr(true);
    const keys = Object.keys(errors) as (keyof TaskDraft)[];
    if (keys.length) {
      const first = document.getElementById(`f-${keys[0] === "rewardItem" ? "item" : keys[0] === "noneAck" ? "title" : keys[0]}`) ?? document.getElementById("f-title");
      first?.scrollIntoView({ block: "center", behavior: "smooth" });
      first?.focus({ preventScroll: true });
      toast.error(t("fixErrors", { n: keys.length }));
      return;
    }
    setConfirm(true);
  };

  const nextStep = () => {
    const e: Errors = {};
    for (const k of STEP_FIELDS[step]) if (errors[k]) e[k] = errors[k];
    setStepErr(e);
    if (Object.keys(e).length) return;
    if (step < 2) setStep(step + 1);
    else toForm("steps");
  };

  const previewTask = taskFromDraft(d, true);
  const header = (
    <PageHeader
      crumbs={[{ label: tL("taskSquare"), href: "/app/tasks" }, { label: tL("myTasks"), href: "/app/tasks" }, { label: t("title") }]}
      title={t("title")}
      description={mode === "entry" ? t("subtitle") : mode === "steps" ? t("stepsSubtitle") : t("formSubtitle")}
      actions={
        <Button asChild variant="ghost">
          <Link href="/app/tasks">
            <ArrowLeft />
            {t("backToTasks")}
          </Link>
        </Button>
      }
    />
  );

  // ── Entry: chat with the agent, or go step by step ──
  if (mode === "entry") {
    return (
      <div className="mx-auto max-w-content px-4 pb-16 md:px-8">
        {header}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="flex flex-col rounded-card border border-line bg-surface">
            <div className="flex items-center gap-2 border-b border-line px-5 py-4">
              <MessageSquareText className="size-5 text-sambal" strokeWidth={1.75} aria-hidden />
              <h2 className="font-semibold text-ink">{t("agent.title")}</h2>
            </div>
            <div className="flex max-h-[420px] min-h-[220px] flex-col gap-3 overflow-y-auto px-5 py-5" aria-live="polite">
              <p className="max-w-[85%] rounded-control rounded-tl-sm bg-surface-2 px-4 py-3 text-[15px] text-ink">{t("agent.hello")}</p>
              {messages.map((m, i) => (
                <p
                  key={i}
                  className={cn(
                    "max-w-[85%] whitespace-pre-line rounded-control px-4 py-3 text-[15px]",
                    m.from === "me" ? "self-end rounded-tr-sm bg-kopi text-white" : "rounded-tl-sm bg-surface-2 text-ink",
                  )}
                >
                  {tx(m.text)}
                </p>
              ))}
              {thinking && (
                <p className="flex max-w-[85%] items-center gap-2 rounded-control rounded-tl-sm bg-surface-2 px-4 py-3 text-[15px] text-ink-muted">
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
                  {t("agent.thinking")}
                </p>
              )}
              <div ref={chatEnd} />
            </div>
            <div className="border-t border-line p-4">
              <Label htmlFor="agent-input" className="sr-only">
                {t("agent.inputLabel")}
              </Label>
              <Textarea
                id="agent-input"
                rows={3}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
                }}
                placeholder={messages.length ? t("agent.followPlaceholder") : t("agent.placeholder")}
              />
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  variant="ghost"
                  size="sm"
                  className="self-start"
                  onClick={() => {
                    setInput(samples[Math.min(sampleIdx, samples.length - 1)]);
                    setSampleIdx((i) => i + 1);
                  }}
                >
                  <Sparkles />
                  {sampleIdx === 0 ? t("agent.sample") : t("agent.sampleMore")}
                </Button>
                <div className="flex gap-2">
                  <Button variant="outline" disabled={!input.trim() || thinking} onClick={send}>
                    {thinking ? <Loader2 className="animate-spin" /> : <Send />}
                    {t("agent.send")}
                  </Button>
                  <Button disabled={messages.length === 0} onClick={() => toForm("agent")}>
                    <ClipboardList />
                    {t("agent.toForm")}
                  </Button>
                </div>
              </div>
            </div>
          </section>

          <aside className="flex flex-col gap-4">
            <AgentSlip d={d} touched={messages.length > 0} />
            <div className="rounded-card border border-line bg-surface p-5">
              <p className="font-semibold text-ink">{t("manual.title")}</p>
              <p className="mt-1 text-sm text-ink-muted">{t("manual.body")}</p>
              <Button variant="outline" className="mt-4 w-full" onClick={() => { setMode("steps"); setStep(0); }}>
                <ListChecks />
                {t("manual.cta")}
              </Button>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // ── Steps: 任务与门店 → 报酬与到店 → 交付与截止 ──
  if (mode === "steps") {
    const titles = [t("groups.info"), t("groups.reward"), t("groups.delivery")];
    return (
      <div className="mx-auto max-w-content px-4 pb-16 md:px-8">
        {header}
        <div className="mx-auto max-w-[720px]">
          <ol className="mb-6 grid grid-cols-3 gap-2">
            {titles.map((s, i) => (
              <li key={s} aria-current={i === step ? "step" : undefined} className="flex flex-col gap-2">
                <span className={cn("h-1 rounded-full", i <= step ? "bg-kopi" : "bg-line")} aria-hidden />
                <span className={cn("text-xs sm:text-sm", i === step ? "font-semibold text-ink" : "text-ink-muted")}>
                  <span className="font-mono">{i + 1}</span> · {s}
                </span>
              </li>
            ))}
          </ol>
          <section className="rounded-card border border-line bg-surface p-5 md:p-6">
            <h2 className="mb-5 text-h3 font-semibold text-ink">{titles[step]}</h2>
            {step === 0 && <InfoFields d={d} set={set} err={stepErr} />}
            {step === 1 && <RewardFields d={d} set={set} err={stepErr} />}
            {step === 2 && <DeliveryFields d={d} set={set} err={stepErr} />}
          </section>
          <div className="mt-5 flex items-center justify-between gap-3">
            <Button variant="ghost" onClick={() => (step === 0 ? setMode("entry") : setStep(step - 1))}>
              <ArrowLeft />
              {t("prev")}
            </Button>
            <Button onClick={nextStep}>
              {step < 2 ? t("next") : t("toForm")}
              <ArrowRight />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── The shared recruitment form with a live creator preview ──
  return (
    <div className="mx-auto max-w-content px-4 pb-36 md:px-8 md:pb-28">
      {header}

      {source && (
        <div className="mb-6 flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ink">
            {source === "agent" ? t("banner.agent") : source === "steps" ? t("banner.steps") : t("banner.draft")}{" "}
            <span className="text-ink-muted">{t("banner.count", { filled: REQUIRED.length - missing.length, total: REQUIRED.length })}</span>
          </p>
          {missing.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-ink-muted">{t("banner.missing")}</span>
              {missing.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    const el = document.getElementById(`f-${FIELD_OF[k] === "rewardItem" ? "item" : FIELD_OF[k]}`) ?? document.getElementById("f-title");
                    el?.scrollIntoView({ block: "center", behavior: "smooth" });
                    el?.focus({ preventScroll: true });
                  }}
                  className="rounded-full bg-sambal-soft px-2.5 py-1 text-xs font-medium text-sambal-hover hover:bg-sambal/15"
                >
                  {t(`items.${k}`)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-5">
          {(
            [
              ["info", InfoFields],
              ["reward", RewardFields],
              ["delivery", DeliveryFields],
            ] as const
          ).map(([k, Fields], i) => (
            <section key={k} className="rounded-card border border-line bg-surface p-5 md:p-6">
              <h2 className="mb-5 flex items-baseline gap-2 text-h3 font-semibold text-ink">
                <span className="font-mono text-sm text-ink-faint">0{i + 1}</span>
                {t(`groups.${k}`)}
              </h2>
              <Fields d={d} set={set} err={formErr} />
            </section>
          ))}
        </div>
        <aside className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
          <TaskPreview title={d.title} task={previewTask} cover={unsplash(d.cover)} tabs />
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-[60px] z-20 border-t border-line bg-surface md:bottom-0 md:left-[232px]">
        <div className="mx-auto flex max-w-content items-center justify-between gap-2 px-4 py-3 md:px-8">
          <Button variant="ghost" onClick={() => setMode(source === "steps" ? "steps" : "entry")} className="px-2 sm:px-4">
            <ArrowLeft />
            <span className="hidden sm:inline">{t("prev")}</span>
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" className="lg:hidden" onClick={() => setMobilePreview(true)}>
              <Eye />
              <span className="hidden sm:inline">{t("preview")}</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                save("draft");
                toast.success(t("draftSaved"));
                router.push("/app/tasks");
              }}
            >
              {t("saveDraft")}
            </Button>
            <Button onClick={tryPublish}>{t("publish")}</Button>
          </div>
        </div>
      </div>

      <Dialog open={mobilePreview} onOpenChange={setMobilePreview}>
        <DialogContent closeLabel={t("close")} className="max-w-[420px] bg-surface-2">
          <DialogHeader>
            <DialogTitle>{t("preview")}</DialogTitle>
          </DialogHeader>
          <TaskPreview title={d.title} task={previewTask} cover={unsplash(d.cover)} tabs />
        </DialogContent>
      </Dialog>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent closeLabel={t("close")} className="max-w-[460px]">
          <DialogHeader>
            <DialogTitle>{t("confirm.title")}</DialogTitle>
            <DialogDescription>{t("confirm.body", { slots: d.slots, date: d.applyDeadline ? formatDate(d.applyDeadline, locale) : "—" })}</DialogDescription>
          </DialogHeader>
          <TaskPreview title={d.title} task={previewTask} cover={unsplash(d.cover)} view="card" frame={false} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              {t("confirm.back")}
            </Button>
            <Button
              onClick={() => {
                const id = save("active");
                toast.success(t("confirm.done"));
                router.push(`/app/tasks/${id}?tab=applications&published=1`);
              }}
            >
              {t("confirm.publish")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
