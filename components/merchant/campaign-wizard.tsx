"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ClipboardPaste,
  FileText,
  FileUp,
  Image as ImageIcon,
  ListChecks,
  ListOrdered,
  Loader2,
  MapPin,
  Mic,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link, useRouter } from "@/i18n/routing";
import { useShell } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError, FieldHint, Label, Segmented, Select, Textarea, ToggleChip } from "@/components/ui/form-controls";
import { CreatorDrawer, CreatorProfile } from "./creator-drawer";
import { useRewardLabel } from "./reward";
import { cashFee, cashInputs, isCash } from "@/lib/domain/fee";
import { MatchProgress } from "./match-progress";
import { PlatformIcon } from "@/components/ai/platform-icon";
import { generatePersonasRemote, parseBriefRemote, savePersonasRemote, useAiMatch } from "@/lib/client/ai";
import { useDemo } from "@/lib/demo/store";
import { formatDate, useText } from "@/lib/demo/text";
import { BRIEF_REQUIRED, SAMPLE_BRIEF_EN, briefErrors, briefMissing, parseBriefText, type BriefKey } from "@/lib/demo/brief-parse";
import {
  DEFAULT_FILTERS,
  SAMPLE_BRIEF_MISSING,
  TODAY,
  addDays,
  areaName,
  campaignKeywords,
  currentStore,
  emptyBrief,
  fulfilmentRate,
  generateInsights,
  generateKeywords,
  getProfile,
  matchForCampaign,
  regions,
  unsplash,
} from "@/lib/mock/merchant";
import { KEYWORD_CATEGORIES, VOCAB, headlineKeywords } from "@/lib/domain/keywords";
import { creatorOf, creators } from "@/lib/mock/creators";
import { cn, EASE, formatCompact, formatRM } from "@/lib/utils";
import type {
  Activity,
  CampaignBrief,
  CampaignFilters,
  CampaignObjective,
  ContentFormat,
  Insight,
  Language,
  Persona,
  Platform,
  RewardType,
  Text,
  TimeSlot,
} from "@/types";

type Step = 1 | 2 | 3 | 4;
type BriefMode = "entry" | "manual" | "form";

interface Material {
  id: string;
  name: string;
  kind: "image" | "video" | "doc";
  status: "ok" | "failed";
  shareAfterConfirm: boolean;
}

interface WizardState {
  id: string;
  title: string;
  objective: CampaignObjective;
  goalText: string;
  materials: Material[];
  targetAreas: string[];
  generated: boolean;
  insights: Insight[];
  keywords: Text[];
  personas: Persona[];
  /** New personas from brief → personas, waiting for the merchant to confirm replacing the current ones. */
  personaProposal: Persona[] | null;
  personasBusy: boolean;
  referenceLink: string;
  filters: CampaignFilters;
  selected: string[];
  dismissed: string[];
  brief: CampaignBrief;
  briefMode: BriefMode;
  briefSource: "import" | "manual" | "prefill" | null;
  /** Who tidied the imported brief: the model (Qwen) or the label rules (no key / timeout). */
  briefParsedBy?: "ai" | "rules";
  briefImport: string;
  briefFilled: BriefKey[];
  manualStep: 0 | 1 | 2;
  scale: "50" | "100" | "custom";
  customScale: string;
  message: string;
}

const SAMPLE_FILES: Omit<Material, "id" | "status" | "shareAfterConfirm">[] = [
  { name: "oat-latte.jpg", kind: "image" },
  { name: "storefront.jpg", kind: "image" },
  { name: "menu-dec.pdf", kind: "doc" },
  { name: "promo-15s.mp4", kind: "video" },
];

const SLOT_HOURS: Record<TimeSlot, Text> = {
  weekday_lunch: { zh: "工作日 11:30–14:00", en: "Weekdays 11:30–14:00" },
  weekday_evening: { zh: "工作日 18:00–21:00", en: "Weekdays 18:00–21:00" },
  weekend: { zh: "周末 10:00–18:00", en: "Weekends 10:00–18:00" },
};

const uid = () => Math.random().toString(36).slice(2, 9);

/** The store's category for brief → personas (Sudut Kopi is a café; from STORE_KEYWORDS). */
const STORE_CATEGORY: Text = { zh: "咖啡烘焙店", en: "Café & bakery" };

function freshBrief(): CampaignBrief {
  // Dates and visit times start empty so the merchant (or the import) sets them.
  return { ...emptyBrief(), visitSlots: "", draftDue: "", publishDue: "" };
}

function initialState(): WizardState {
  return {
    id: `act-${uid()}`,
    title: "",
    objective: "new_product",
    goalText: "",
    materials: [],
    targetAreas: ["kl", "klang-valley"],
    generated: false,
    insights: [],
    keywords: [],
    personas: [],
    personaProposal: null,
    personasBusy: false,
    referenceLink: "",
    filters: DEFAULT_FILTERS,
    selected: [],
    dismissed: [],
    brief: freshBrief(),
    briefMode: "entry",
    briefSource: null,
    briefImport: "",
    briefFilled: [],
    manualStep: 0,
    scale: "50",
    customScale: "",
    message: "",
  };
}

function fromActivity(a: Activity, locale: string): WizardState {
  const tx = (v: Text) => (typeof v === "string" ? v : locale === "zh" ? v.zh : v.en);
  const brief = a.brief ?? freshBrief();
  return {
    ...initialState(),
    id: a.id,
    title: tx(a.title),
    objective: a.objective ?? "new_product",
    generated: !!a.insights?.length || !!a.keywords?.length,
    insights: a.insights ?? [],
    keywords: a.keywords ?? [],
    personas: a.personas ?? [],
    filters: a.filters ?? DEFAULT_FILTERS,
    selected: a.candidates ?? [],
    brief,
    briefMode: briefMissing(brief).length < BRIEF_REQUIRED.length - 2 ? "form" : "entry",
    briefSource: briefMissing(brief).length < BRIEF_REQUIRED.length - 2 ? "prefill" : null,
    scale: a.targetCount === 100 ? "100" : a.targetCount && a.targetCount !== 50 ? "custom" : "50",
    customScale: a.targetCount && ![50, 100].includes(a.targetCount) ? String(a.targetCount) : "",
  };
}

type Set = (p: Partial<WizardState>) => void;

/** What the merchant wrote in step 1 and the brief: the rules pull library keywords out of it. */
function wizardTexts(state: WizardState, tx: (v: Text) => string) {
  return [...state.keywords.map(tx), state.goalText, state.brief.experience, state.brief.keyMessage, state.brief.mustShoot];
}

// ───────────────────────── Stepper ─────────────────────────

function Stepper({ step, reached, onGo }: { step: Step; reached: Step; onGo: (s: Step) => void }) {
  const t = useTranslations("wiz");
  return (
    <ol className="flex min-w-0 items-center gap-1.5 md:gap-3">
      {([1, 2, 3, 4] as Step[]).map((s) => {
        const done = s < step;
        const active = s === step;
        const can = s <= reached;
        return (
          <li key={s} className="flex min-w-0 items-center gap-1.5 md:gap-3">
            {s > 1 && <span className={cn("h-0.5 w-3 shrink-0 md:w-8", s <= reached ? "bg-kopi" : "bg-line")} aria-hidden />}
            <button
              type="button"
              disabled={!can}
              onClick={() => onGo(s)}
              aria-current={active ? "step" : undefined}
              aria-label={t(`steps.s${s}`)}
              className="flex min-h-9 min-w-0 items-center gap-2 disabled:cursor-not-allowed"
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full font-mono text-xs font-medium",
                  active ? "bg-sambal text-white" : done ? "bg-kopi text-white" : "border border-line bg-surface text-ink-faint",
                )}
              >
                {done ? <Check className="size-3.5" strokeWidth={2.5} /> : s}
              </span>
              <span className={cn("hidden truncate text-sm lg:inline", active ? "font-semibold text-ink" : "text-ink-muted")}>{t(`steps.s${s}`)}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// ───────────────────────── Step 1 ─────────────────────────

/** Personas with the confirmed insight each was derived from. */
function PersonaList({ personas }: { personas: Persona[] }) {
  const t = useTranslations("wiz");
  const tx = useText();
  return (
    <ul className="mt-1.5 flex flex-col gap-2.5">
      {personas.map((p, i) => (
        <li key={p.id}>
          <p className="font-semibold text-ink">
            <span className="mr-1.5 font-mono text-xs text-sambal">{String.fromCharCode(65 + i)}</span>
            {tx(p.title)}
          </p>
          <p className="text-xs text-ink-muted">{tx(p.description)}</p>
          {p.evidence && (
            <p className="mt-0.5 flex items-end gap-2 font-mono text-[11px] text-ink-faint">
              <span className="shrink-0">{t("s1.personaEvidence")}</span>
              <span className="leader" aria-hidden />
              <span className="truncate text-right">
                {t(`groups.${p.evidence.group}`)} · {tx(p.evidence.text)}
              </span>
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

/** "AI 优化达人策略", printed as an order slip once generated. */
function StrategySlip({
  state,
  set,
  generating,
  onGenerate,
  onPersonas,
  onApplyPersonas,
}: {
  state: WizardState;
  set: Set;
  generating: boolean;
  onGenerate: () => void;
  onPersonas: () => void;
  onApplyPersonas: (apply: boolean) => void;
}) {
  const t = useTranslations("wiz");
  const tx = useText();
  const reduce = useReducedMotion();
  const [adding, setAdding] = useState(false);
  const [kw, setKw] = useState("");
  const confirmed = state.insights.filter((i) => !i.unconfirmed);
  const pending = state.insights.filter((i) => i.unconfirmed);
  const groups = ["selling_point", "audience", "scene", "angle"] as const;

  if (!state.generated && !generating) {
    return (
      <div className="rounded-card border border-dashed border-ink-faint/50 bg-surface p-5">
        <p className="flex items-center gap-2 font-semibold text-ink">
          <Sparkles className="size-4 text-sambal" strokeWidth={1.75} aria-hidden />
          {t("s1.strategyTitle")}
        </p>
        <p className="mt-2 text-sm text-ink-muted">{t("s1.strategyEmpty")}</p>
        <ul className="mt-4 flex flex-col gap-1.5 font-mono text-xs text-ink-faint">
          {(["kw", "persona", "pending"] as const).map((k) => (
            <li key={k} className="flex items-end gap-2">
              <span>{t(`s1.strategyWill.${k}`)}</span>
              <span className="leader" aria-hidden />
              <span>…</span>
            </li>
          ))}
        </ul>
        <Button className="mt-5 w-full" onClick={onGenerate}>
          <Sparkles />
          {t("s1.generate")}
        </Button>
      </div>
    );
  }

  if (generating) {
    return (
      <div className="receipt-shadow" aria-busy>
        <div className="receipt-paper px-5 font-mono text-[13px]">
          <p className="text-center text-[11px] uppercase tracking-[0.2em] text-ink-faint">{t("s1.slipHead")}</p>
          <p className="mt-3 flex items-center justify-center gap-2 text-sm text-ink-muted">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {t("s1.generating")}
          </p>
          <div className="rule-dashed my-4" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="my-2 h-3 animate-pulse rounded-sm bg-surface-2" style={{ width: `${90 - i * 12}%` }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={reduce ? false : { clipPath: "inset(0 0 100% 0)", y: -8 }}
      animate={{ clipPath: "inset(0 0 0% 0)", y: 0 }}
      transition={{ duration: 0.42, ease: EASE }}
      className="receipt-shadow"
    >
      <div className="receipt-paper px-5 text-[13px]">
        <div className="text-center font-mono">
          <p className="text-[11px] uppercase tracking-[0.2em] text-ink-faint">{t("s1.slipHead")}</p>
          <p className="mt-1 text-xs text-ink-muted">
            {tx(currentStore.name)} · {t("s1.slipVersion")}
          </p>
        </div>
        <div className="rule-dashed my-3" />

        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-faint">{t("s1.keywords")}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {state.keywords.map((k, i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded-sm bg-surface-2 py-0.5 pl-2 pr-1 text-xs text-ink">
              {tx(k)}
              <button type="button" aria-label={t("remove")} onClick={() => set({ keywords: state.keywords.filter((_, j) => j !== i) })} className="grid size-5 place-items-center rounded-sm text-ink-faint hover:text-ink">
                <X className="size-3" />
              </button>
            </span>
          ))}
          {adding ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (kw.trim()) set({ keywords: [...state.keywords, kw.trim()] });
                setKw("");
                setAdding(false);
              }}
            >
              <Input autoFocus value={kw} onChange={(e) => setKw(e.target.value)} onBlur={() => setAdding(false)} className="h-7 w-28 px-2 text-xs" aria-label={t("s1.addKeyword")} />
            </form>
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-6 items-center gap-1 rounded-sm border border-dashed border-line px-2 text-xs text-ink-muted hover:text-ink">
              <Plus className="size-3" aria-hidden />
              {t("s1.addKeyword")}
            </button>
          )}
        </div>

        <div className="rule-dashed my-3" />
        <dl className="flex flex-col gap-2.5">
          {groups.map((g) => {
            const items = confirmed.filter((i) => i.group === g);
            if (!items.length) return null;
            return (
              <div key={g}>
                <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-faint">{t(`groups.${g}`)}</dt>
                {items.map((i) => (
                  <dd key={i.id} className="mt-1 flex items-end gap-2">
                    <span className="text-ink">{tx(i.text)}</span>
                    {i.source && (
                      <>
                        <span className="leader" aria-hidden />
                        <span className="shrink-0 font-mono text-[11px] text-ink-faint">{tx(i.source)}</span>
                      </>
                    )}
                  </dd>
                ))}
              </div>
            );
          })}
        </dl>

        {pending.length > 0 && (
          <>
            <div className="rule-dashed my-3" />
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-warning-text">{t("s1.pending")}</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {pending.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2">
                  <span className="text-ink">{tx(i.text)}</span>
                  <button
                    type="button"
                    onClick={() => set({ insights: state.insights.map((x) => (x.id === i.id ? { ...x, unconfirmed: false } : x)) })}
                    className="shrink-0 rounded-sm px-1.5 py-0.5 text-xs font-medium text-kopi hover:bg-surface-2"
                  >
                    {t("s1.confirm")}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="rule-dashed my-3" />
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-faint">{t("s1.personas")}</p>
          <button
            type="button"
            onClick={onPersonas}
            disabled={state.personasBusy || !confirmed.length}
            className="inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-medium text-kopi hover:bg-surface-2 disabled:opacity-50"
          >
            {state.personasBusy ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <Sparkles className="size-3" aria-hidden />}
            {t("s1.personasFromInsights")}
          </button>
        </div>
        {state.personasBusy && !state.personas.length ? (
          <p className="mt-2 flex items-center gap-2 text-xs text-ink-muted">
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
            {t("s1.personasBusy")}
          </p>
        ) : !state.personas.length ? (
          <p className="mt-2 text-xs text-ink-muted">{t("s1.personasEmpty")}</p>
        ) : (
          <PersonaList personas={state.personas} />
        )}
        {state.personaProposal && (
          <div className="mt-3 rounded-control border border-kopi/30 bg-surface-2 p-3" role="alert">
            <p className="text-xs font-medium text-ink">{t("s1.personasProposal", { n: state.personaProposal.length, m: state.personas.length })}</p>
            <PersonaList personas={state.personaProposal} />
            <div className="mt-2 flex gap-2">
              <Button size="sm" onClick={() => onApplyPersonas(true)}>
                {t("s1.personasReplace")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onApplyPersonas(false)}>
                {t("s1.personasKeep")}
              </Button>
            </div>
          </div>
        )}
        <div className="rule-dashed my-3" />
        <button type="button" onClick={onGenerate} className="mx-auto flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink">
          <RefreshCw className="size-3.5" aria-hidden />
          {t("s1.regenerate")}
        </button>
      </div>
    </motion.div>
  );
}

function StepOne({
  state,
  set,
  generating,
  onGenerate,
  onPersonas,
  onApplyPersonas,
}: {
  state: WizardState;
  set: Set;
  generating: boolean;
  onGenerate: () => void;
  onPersonas: () => void;
  onApplyPersonas: (apply: boolean) => void;
}) {
  const t = useTranslations("wiz");
  const tx = useText();
  const locale = useLocale();
  const fileRef = useRef<HTMLInputElement>(null);
  // Regions of the keyword library (Malaysia only): the library tags creators by region, not by district.
  const cityAreas = regions.filter((r) => r.id !== "overseas" && r.id !== "travel");

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex flex-col gap-5">
        <section className="rounded-card border border-line bg-surface p-5 md:p-6">
          <h2 className="text-h3 font-semibold text-ink">{t("s1.goalTitle")}</h2>
          <div role="radiogroup" aria-label={t("s1.goalTitle")} className="mt-4 grid gap-2 sm:grid-cols-3">
            {(["new_product", "grand_opening", "foot_traffic"] as CampaignObjective[]).map((o) => (
              <button
                key={o}
                type="button"
                role="radio"
                aria-checked={state.objective === o}
                onClick={() => set({ objective: o })}
                className={cn("rounded-control border p-3.5 text-left transition-colors duration-fast", state.objective === o ? "border-kopi bg-kopi text-white" : "border-line hover:border-ink-faint")}
              >
                <span className="block text-sm font-semibold">{t(`objective.${o}`)}</span>
                <span className={cn("mt-0.5 block text-xs", state.objective === o ? "text-kopi-muted" : "text-ink-muted")}>{t(`objective.${o}_desc`)}</span>
              </button>
            ))}
          </div>
          <div className="mt-5 grid gap-5">
            <div>
              <Label htmlFor="title">{t("s1.name")}</Label>
              <Input id="title" value={state.title} onChange={(e) => set({ title: e.target.value })} placeholder={t("s1.namePlaceholder")} />
            </div>
            <div>
              <Label htmlFor="goal">{t("s1.need")}</Label>
              <Textarea id="goal" value={state.goalText} onChange={(e) => set({ goalText: e.target.value })} placeholder={t("s1.needPlaceholder")} rows={4} />
              <FieldHint>{t("s1.needHint")}</FieldHint>
            </div>
          </div>
        </section>

        <section className="rounded-card border border-line bg-surface p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-h3 font-semibold text-ink">{t("s1.materials")}</h2>
              <p className="mt-1 text-xs text-ink-muted">{t("s1.materialsHint")}</p>
            </div>
            <div className="flex gap-2">
              <input
                ref={fileRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  set({
                    materials: [
                      ...state.materials,
                      ...files.map<Material>((f) => ({
                        id: uid(),
                        name: f.name,
                        kind: f.type.startsWith("image") ? "image" : f.type.startsWith("video") ? "video" : "doc",
                        status: "ok",
                        shareAfterConfirm: false,
                      })),
                    ],
                  });
                  e.target.value = "";
                }}
              />
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload />
                {t("s1.upload")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={state.materials.length >= SAMPLE_FILES.length}
                onClick={() => {
                  const names = new Set(state.materials.map((m) => m.name));
                  const added = SAMPLE_FILES.filter((f) => !names.has(f.name)).map<Material>((f) => ({ ...f, id: uid(), status: f.kind === "video" ? "failed" : "ok", shareAfterConfirm: f.kind === "doc" }));
                  set({ materials: [...state.materials, ...added] });
                }}
              >
                {t("s1.useSamples")}
              </Button>
            </div>
          </div>
          {state.materials.length === 0 ? (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-4 flex w-full flex-col items-center gap-2 rounded-control border border-dashed border-line px-6 py-8 text-sm text-ink-muted transition-colors duration-fast hover:border-ink-faint"
            >
              <Upload className="size-5 text-ink-faint" aria-hidden />
              {t("s1.dropzone")}
            </button>
          ) : (
            <ul className="mt-4 flex flex-col divide-y divide-line rounded-control border border-line">
              {state.materials.map((m) => {
                const Icon = m.kind === "image" ? ImageIcon : m.kind === "video" ? Video : FileText;
                return (
                  <li key={m.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                    <Icon className={cn("size-4 shrink-0", m.status === "failed" ? "text-danger" : "text-ink-faint")} strokeWidth={1.75} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-[13px] text-ink">{m.name}</span>
                      {m.status === "failed" && <span className="text-xs text-danger">{t("s1.failed")}</span>}
                    </span>
                    {m.status === "failed" ? (
                      <span className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            set({ materials: state.materials.map((x) => (x.id === m.id ? { ...x, status: "ok" } : x)) });
                            toast.success(t("s1.retried"));
                          }}
                        >
                          <RefreshCw />
                          {t("s1.retry")}
                        </Button>
                        <Button variant="ghost" size="sm" className="text-ink-muted" onClick={() => set({ materials: state.materials.filter((x) => x.id !== m.id) })}>
                          {t("remove")}
                        </Button>
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Select
                          aria-label={t("s1.visibility")}
                          value={m.shareAfterConfirm ? "share" : "private"}
                          onChange={(e) => set({ materials: state.materials.map((x) => (x.id === m.id ? { ...x, shareAfterConfirm: e.target.value === "share" } : x)) })}
                          className="h-9 text-xs"
                          wrapperClassName="w-[150px]"
                        >
                          <option value="private">{t("s1.private")}</option>
                          <option value="share">{t("s1.shareLater")}</option>
                        </Select>
                        <button type="button" aria-label={t("remove")} onClick={() => set({ materials: state.materials.filter((x) => x.id !== m.id) })} className="grid size-9 place-items-center rounded-control text-ink-faint hover:bg-surface-2 hover:text-ink">
                          <X className="size-4" />
                        </button>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-card border border-line bg-surface md:grid md:grid-cols-[200px_minmax(0,1fr)]">
          <img src={currentStore.image} alt="" className="aspect-[16/9] h-full w-full object-cover md:aspect-auto" />
          <div className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">{t("s1.storeCard")}</p>
            <p className="mt-1 font-semibold text-ink">
              {tx(currentStore.name)} · {areaName(currentStore.area, locale)}
            </p>
            <p className="mt-1 flex items-start gap-1 text-xs text-ink-muted">
              <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {currentStore.address}
            </p>
            <a href={currentStore.mapUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-medium text-kopi underline underline-offset-4">
              {t("s1.openMap")}
            </a>
            <div className="mt-4">
              <p className="text-[13px] font-medium text-ink">{t("s1.reachAreas")}</p>
              <p className="mb-2 text-xs text-ink-muted">{t("s1.reachAreasHint")}</p>
              <div className="flex flex-wrap gap-1.5">
                {cityAreas.map((a) => (
                  <ToggleChip
                    key={a.id}
                    selected={state.targetAreas.includes(a.id)}
                    onClick={() => set({ targetAreas: state.targetAreas.includes(a.id) ? state.targetAreas.filter((x) => x !== a.id) : [...state.targetAreas, a.id] })}
                  >
                    {areaName(a.id, locale)}
                  </ToggleChip>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-[88px] lg:self-start">
        <StrategySlip state={state} set={set} generating={generating} onGenerate={onGenerate} onPersonas={onPersonas} onApplyPersonas={onApplyPersonas} />
      </aside>
    </div>
  );
}

// ───────────────────────── Step 2 ─────────────────────────

function ChipGroup<T extends string>({ label, values, options, onChange }: { label: string; values: T[]; options: { value: T; label: string }[]; onChange: (v: T[]) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium text-ink">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <ToggleChip key={o.value} selected={values.includes(o.value)} onClick={() => onChange(values.includes(o.value) ? values.filter((v) => v !== o.value) : [...values, o.value])}>
            {o.label}
          </ToggleChip>
        ))}
      </div>
    </div>
  );
}

/** 本次门店: one compact bar above the three columns. */
function StoreBar({ state }: { state: WizardState }) {
  const t = useTranslations("wiz");
  const tx = useText();
  const locale = useLocale();
  return (
    <section className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-card border border-line bg-surface px-4 py-3">
      <img src={currentStore.image} alt="" className="size-10 shrink-0 rounded-control object-cover" />
      <div className="min-w-0">
        <p className="text-sm font-bold text-ink">{tx(currentStore.name)}</p>
        <p className="text-xs text-ink-muted">{t("s2.storeAreas", { areas: state.filters.areas.map((a) => areaName(a, locale)).join(" · ") || "—" })}</p>
      </div>
      {state.keywords.length > 0 && (
        <div className="flex min-w-0 flex-1 flex-wrap justify-end gap-1.5">
          {state.keywords.slice(0, 8).map((k, i) => (
            <span key={i} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-ink-muted">
              {tx(k)}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

function PersonaColumn({ state, set }: { state: WizardState; set: Set }) {
  const t = useTranslations("wiz");
  const tx = useText();
  const locale = useLocale();
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <section className="flex min-h-0 flex-col rounded-card border border-line bg-surface">
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink">{t("s2.personas", { n: state.personas.length })}</h2>
          <button
            type="button"
            onClick={() => {
              const id = uid();
              set({ personas: [...state.personas, { id, title: "", description: "", source: "manual" }] });
              setEditing(id);
            }}
            className="inline-flex min-h-8 items-center gap-1 text-xs text-ink-muted hover:text-ink"
          >
            <Plus className="size-3.5" aria-hidden />
            {t("add")}
          </button>
        </div>
        <ul className="flex flex-col gap-2">
          {state.personas.map((p, i) => (
            <li key={p.id} className="rounded-control bg-surface-2/70 p-3">
              {editing === p.id ? (
                <div className="flex flex-col gap-2">
                  <Input autoFocus className="h-9 text-sm" value={tx(p.title)} placeholder={t("s2.personaTitle")} onChange={(e) => set({ personas: state.personas.map((x) => (x.id === p.id ? { ...x, title: e.target.value } : x)) })} />
                  <Textarea className="min-h-[64px] text-sm" value={tx(p.description)} placeholder={t("s2.personaDesc")} onChange={(e) => set({ personas: state.personas.map((x) => (x.id === p.id ? { ...x, description: e.target.value } : x)) })} />
                  <Button size="sm" variant="kopi" className="self-end" onClick={() => setEditing(null)}>
                    {t("save")}
                  </Button>
                </div>
              ) : (
                <div className="flex gap-1">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">
                      <span className="mr-1 font-mono text-xs text-sambal">{String.fromCharCode(65 + i)}</span>
                      {tx(p.title) || t("untitled")}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">{tx(p.description)}</p>
                    {!!p.keywords?.length && <p className="mt-1 text-[11px] text-ink-faint">{p.keywords.map((k) => tx(k)).join(" · ")}</p>}
                  </div>
                  <button type="button" aria-label={t("edit")} onClick={() => setEditing(p.id)} className="grid size-8 shrink-0 place-items-center rounded-sm text-ink-faint hover:text-ink">
                    <Pencil className="size-3.5" />
                  </button>
                  <button type="button" aria-label={t("remove")} onClick={() => set({ personas: state.personas.filter((x) => x.id !== p.id) })} className="grid size-8 shrink-0 place-items-center rounded-sm text-ink-faint hover:text-danger">
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-4">
          <Label htmlFor="ref">{t("s2.reference")}</Label>
          <Input id="ref" value={state.referenceLink} onChange={(e) => set({ referenceLink: e.target.value })} placeholder="https://www.tiktok.com/@…" />
        </div>
      </div>
    </section>
  );
}

/**
 * The library words the match runs on. Removing or adding one re-runs the match. The model's suggestions
 * (only words from the library) wait in dashed chips until the merchant adds them.
 */
function KeywordBar({ wanted, suggested, onChange }: { wanted: string[]; suggested?: string[]; onChange: (k: string[]) => void }) {
  const t = useTranslations("wiz.s2.kw");
  const tK = useTranslations("taxonomy.kwCategories");
  const tx = useText();
  const [adding, setAdding] = useState(false);
  const extra = (suggested ?? []).filter((k) => !wanted.includes(k));
  return (
    <div className="border-b border-line px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-medium text-ink">{t("title")}</p>
        <button type="button" onClick={() => setAdding(!adding)} aria-expanded={adding} className="text-xs font-medium text-kopi underline-offset-4 hover:underline">
          {adding ? t("doneAdding") : t("add")}
        </button>
      </div>
      <p className="mt-0.5 text-xs text-ink-muted">{t("hint")}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {wanted.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onChange(wanted.filter((x) => x !== k))}
            aria-label={t("remove", { k: tx(k) })}
            className="inline-flex min-h-7 items-center gap-1 rounded-full bg-kopi px-2.5 text-xs text-white transition-colors duration-fast hover:bg-kopi-hover"
          >
            {tx(k)}
            <X className="size-3" aria-hidden />
          </button>
        ))}
        {extra.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onChange([...wanted, k])}
            title={t("suggested")}
            className="inline-flex min-h-7 items-center gap-1 rounded-full border border-dashed border-sambal/70 px-2.5 text-xs text-sambal transition-colors duration-fast hover:bg-sambal-soft/40"
          >
            <Plus className="size-3" aria-hidden />
            {tx(k)}
          </button>
        ))}
        {!wanted.length && <span className="text-xs text-ink-faint">{t("empty")}</span>}
      </div>
      {extra.length > 0 && <p className="mt-1.5 text-[11px] text-sambal">{t("suggestedHint")}</p>}
      {adding && (
        <div className="mt-3 flex max-h-56 flex-col gap-2.5 overflow-y-auto rounded-control border border-line bg-surface-2/40 p-3">
          {KEYWORD_CATEGORIES.filter((c) => c !== "地区").map((c) => (
            <div key={c}>
              <p className="mb-1 text-[11px] text-ink-faint">{tK(c)}</p>
              <div className="flex flex-wrap gap-1">
                {VOCAB.filter((v) => v.category === c).map((v) => {
                  const on = wanted.includes(v.keyword);
                  return (
                    <button
                      key={v.keyword}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onChange(on ? wanted.filter((x) => x !== v.keyword) : [...wanted, v.keyword])}
                      className={cn("min-h-7 rounded-full border px-2 text-xs transition-colors duration-fast", on ? "border-kopi bg-kopi text-white" : "border-line bg-surface text-ink hover:border-ink-faint")}
                    >
                      {tx(v.keyword)}
                      <span className={cn("ml-1 font-mono text-[10px]", on ? "text-white/70" : "text-ink-faint")}>{v.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StepTwo({ state, set }: { state: WizardState; set: Set }) {
  const t = useTranslations("wiz");
  const tx = useText();
  const tCr = useTranslations("creator");
  const tTax = useTranslations("taxonomy");
  const tFmt = useTranslations("orders.format");
  const locale = useLocale();
  const [list, setList] = useState<"matched" | "selected">("matched");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<string | null>(null);
  const setF = (p: Partial<CampaignFilters>) => set({ filters: { ...state.filters, ...p } });
  // The keywords are always explicit: the merchant's own pick, or the store's words plus words from step 1.
  const texts = wizardTexts(state, tx);
  const textsKey = texts.join("\n");
  const wanted = useMemo(() => campaignKeywords(state.filters, textsKey.split("\n")), [state.filters, textsKey]);
  const f = useMemo(() => ({ ...state.filters, keywords: wanted }), [state.filters, wanted]);

  // The rules' list carries each creator's profile and keyword hits; the AI match decides who shows, when
  // (they appear as the scan finds them) and the final order (after the model's read of the personas).
  const local = useMemo(() => matchForCampaign(f), [f]);
  const m = useAiMatch(f, {
    storeName: tx(currentStore.name),
    objective: state.objective,
    goal: state.goalText,
    keywords: state.keywords.map((k) => tx(k)),
    personas: state.personas.map((p) => ({ title: tx(p.title), description: tx(p.description) })),
    locale,
  });
  const matches = useMemo(() => {
    if (m.phase === "done" && m.order) {
      const byId = new Map(local.map((r) => [r.creator.id, r]));
      return m.order.map((id) => byId.get(id)).filter((r): r is (typeof local)[number] => !!r);
    }
    if (m.phase === "scan" || m.phase === "ai") {
      const seen = new Set(m.found);
      return local.filter((r) => seen.has(r.creator.id));
    }
    return local;
  }, [local, m.phase, m.order, m.found]);
  const matching = m.phase === "scan" || m.phase === "ai";
  const visible = matches.filter((m) => !state.dismissed.includes(m.creator.id));
  const rows = (list === "matched" ? visible : state.selected.map((id) => matches.find((m) => m.creator.id === id) ?? { creator: creatorOf(id), hits: [] as (typeof local)[number]["hits"] })).filter((r) => !!r.creator);
  const hitsOf = (id: string) => local.find((r) => r.creator.id === id)?.hits.map((h) => h.keyword);
  const current = focus ?? rows[0]?.creator.id ?? null;
  const toggle = (id: string) => set({ selected: state.selected.includes(id) ? state.selected.filter((x) => x !== id) : [...state.selected, id] });
  const exclude = (id: string) => {
    set({ dismissed: [...state.dismissed, id], selected: state.selected.filter((x) => x !== id) });
    if (focus === id) setFocus(null);
    toast(t("s2.excluded"), {
      action: { label: t("s2.undo"), onClick: () => set({ dismissed: state.dismissed.filter((x) => x !== id) }) },
    });
  };
  const filterCount = [f.areas.length, f.platforms.length, f.formats.length].filter(Boolean).length;

  const actions = (id: string, size: "sm" | "default" = "sm") => {
    const on = state.selected.includes(id);
    return (
      <div className="flex gap-2">
        <Button size={size} variant={on ? "secondary" : "kopi"} className="flex-1" onClick={() => toggle(id)}>
          {on ? <Check /> : <Plus />}
          {on ? t("s2.removeFromList") : t("s2.add")}
        </Button>
        <Button size={size} variant="ghost" className="text-ink-muted" onClick={() => exclude(id)}>
          {t("s2.notFit")}
        </Button>
      </div>
    );
  };

  return (
    // Desktop: the store on top, then three boxes side by side at fixed proportions, each scrolling on its own,
    // so the whole step fits one screen (更改1 §1).
    <div className="flex flex-col gap-4 lg:h-[calc(100svh-212px)] lg:min-h-[520px]">
      <StoreBar state={state} />
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.15fr)_minmax(0,1.05fr)]">
      <PersonaColumn state={state} set={set} />

      {/* Middle: matched / invite list */}
      <section className="flex min-h-0 min-w-0 flex-col rounded-card border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-3">
          <Segmented
            value={list}
            onChange={setList}
            size="sm"
            options={[
              { value: "matched", label: t("s2.matched"), count: visible.length },
              { value: "selected", label: t("s2.selected"), count: state.selected.length },
            ]}
          />
          <button type="button" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} className="inline-flex min-h-9 items-center gap-1.5 text-sm text-ink">
            {t("s2.filters")}
            {filterCount > 0 && <span className="rounded-full bg-kopi px-1.5 font-mono text-[11px] text-white">{filterCount}</span>}
            <ChevronDown className={cn("size-4 transition-transform duration-fast", filtersOpen && "rotate-180")} aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
        {filtersOpen && (
          <div className="grid gap-4 border-b border-line bg-surface-2/40 p-4">
            {/* Only filters the keyword library can answer: region, platform, format. Language, slots, prices and plays aren't in it. */}
            <ChipGroup label={t("s2.areas")} values={f.areas} onChange={(v) => setF({ areas: v })} options={regions.map((r) => ({ value: r.id, label: areaName(r.id, locale) }))} />
            <div className="grid gap-4 md:grid-cols-2">
              <ChipGroup<Platform> label={t("s2.platform")} values={f.platforms} onChange={(v) => setF({ platforms: v })} options={(["tiktok", "instagram", "youtube", "xiaohongshu"] as Platform[]).map((p) => ({ value: p, label: tTax(`platforms.${p}`) }))} />
              <ChipGroup<ContentFormat> label={t("s2.format")} values={f.formats} onChange={(v) => setF({ formats: v })} options={(["short_video", "photo_post"] as ContentFormat[]).map((x) => ({ value: x, label: tFmt(x) }))} />
            </div>
          </div>
        )}
        <KeywordBar wanted={wanted} suggested={m.suggested} onChange={(keywords) => setF({ keywords })} />
        {list === "matched" && <MatchProgress m={m} />}
        {list === "matched" && !matching && matches.length < 3 && (
          <p className="m-4 flex items-start gap-2 rounded-control bg-warning/15 px-3 py-2.5 text-xs text-warning-text">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {t("s2.tooFew", { n: matches.length })}
          </p>
        )}
        {rows.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-ink-muted">{list === "matched" ? (matching ? t("s2.match.waiting") : t("s2.noMatch")) : t("s2.emptyList")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map(({ creator, hits }) => {
              const on = state.selected.includes(creator.id);
              const p = getProfile(creator.id);
              return (
                <li key={creator.id} className={cn("flex items-center gap-3 px-4 py-3 transition-colors duration-fast", matching && "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200", current === creator.id ? "bg-surface-2" : "hover:bg-surface-2/50")}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={t("s2.toggleFor", { handle: creator.handle })}
                    onClick={() => toggle(creator.id)}
                    className="grid size-9 shrink-0 place-items-center"
                  >
                    <span className={cn("grid size-5 place-items-center rounded-sm border", on ? "border-kopi bg-kopi text-white" : "border-ink-faint bg-surface")}>{on && <Check className="size-3.5" strokeWidth={2.5} />}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFocus(creator.id);
                      if (window.innerWidth < 1024) setDrawer(creator.id);
                    }}
                    aria-current={current === creator.id || undefined}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <img src={creator.avatar} alt="" className="size-11 shrink-0 rounded-full object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-ink">{creator.name}</span>
                        {creator.platforms.map((pl) => (
                          <PlatformIcon key={pl} platform={pl} className="size-3.5 shrink-0 text-ink-muted" />
                        ))}
                        {p.flags.test && <span className="shrink-0 rounded-full bg-surface-2 px-1.5 text-[10px] text-ink-muted">{tCr("flags.test")}</span>}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-ink-muted">
                        @{creator.handle} · {p.regions.length ? p.regions.map((r) => areaName(r, locale)).join(" · ") : tCr("regionUnknown")}
                      </span>
                      <span className="mt-1 flex flex-wrap gap-1">
                        {(hits.length ? hits.map((h) => h.keyword) : headlineKeywords(p)).slice(0, 4).map((k) => (
                          <span key={k} className={cn("rounded-full px-1.5 py-px text-[11px]", hits.length ? "bg-kopi/10 text-kopi" : "bg-surface-2 text-ink-muted")}>
                            {tx(k)}
                          </span>
                        ))}
                        {p.flags.fewSamples && <span className="rounded-full bg-warning/15 px-1.5 py-px text-[11px] text-warning-text">{tCr("flags.fewSamples")}</span>}
                      </span>
                      {m.ai[creator.id]?.reason && (
                        <span className="mt-1 line-clamp-2 block text-xs text-kopi" title={m.ai[creator.id]?.fit != null ? t("s2.match.fit", { n: m.ai[creator.id]!.fit! }) : undefined}>
                          <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-sambal">AI</span>
                          {m.ai[creator.id]!.reason}
                        </span>
                      )}
                    </span>
                    {p.quote && <span className="hidden shrink-0 font-mono text-xs tabular-nums text-ink-muted sm:block">{formatRM(p.quote.min)}+</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {state.dismissed.length > 0 && list === "matched" && (
          <p className="border-t border-line px-4 py-3 text-xs text-ink-muted">
            {t("s2.dismissedCount", { n: state.dismissed.length })}{" "}
            <button type="button" className="font-medium text-kopi underline underline-offset-4" onClick={() => set({ dismissed: [] })}>
              {t("s2.restore")}
            </button>
          </p>
        )}
        </div>
      </section>

      {/* Right: details of the focused creator (wide screens; a sheet otherwise) */}
      <section className="hidden min-h-0 min-w-0 overflow-y-auto rounded-card border border-line bg-surface lg:block">
        {current ? (
          <>
            <div className="sticky top-0 z-10 border-b border-line bg-surface p-3">{actions(current)}</div>
            <CreatorProfile key={current} creatorId={current} matched={hitsOf(current)} />
          </>
        ) : (
          <p className="p-6 text-sm text-ink-muted">{t("s2.pickOne")}</p>
        )}
      </section>

      </div>
      <CreatorDrawer creatorId={drawer} onClose={() => setDrawer(null)} footer={(id) => actions(id, "default")} />
    </div>
  );
}

// ───────────────────────── Step 3 ─────────────────────────

function BriefFields({ state, set, group, showErr }: { state: WizardState; set: Set; group: "experience" | "deliverable" | "visit" | "confirmed"; showErr: boolean }) {
  const t = useTranslations("wiz");
  const tTax = useTranslations("taxonomy");
  const tFmt = useTranslations("orders.format");
  const tErr = useTranslations("wiz.errors");
  const b = state.brief;
  const setB = (p: Partial<CampaignBrief>) => set({ brief: { ...b, ...p } });
  const errs = showErr ? briefErrors(b) : {};
  // A min above the max is flagged as you type, not only on confirm.
  const feeErr = briefErrors(b).reward;
  const flag = (k: BriefKey) => (state.briefSource === "import" && !state.briefFilled.includes(k) && !errs[k as keyof typeof errs] ? t("s3.notInImport") : undefined);
  const req = <span className="text-sambal"> *</span>;
  const text = (k: keyof CampaignBrief, opts: { area?: boolean; placeholder?: string; required?: boolean } = {}) => {
    const e = errs[k as BriefKey];
    return (
      <div>
        <Label htmlFor={`b-${k}`}>
          {t(`brief.${k}`)}
          {opts.required && req}
        </Label>
        {opts.area ? (
          <Textarea id={`b-${k}`} rows={2} className="min-h-[64px]" aria-invalid={!!e} value={String(b[k] ?? "")} placeholder={opts.placeholder} onChange={(ev) => setB({ [k]: ev.target.value } as Partial<CampaignBrief>)} />
        ) : (
          <Input id={`b-${k}`} aria-invalid={!!e} value={String(b[k] ?? "")} placeholder={opts.placeholder} onChange={(ev) => setB({ [k]: ev.target.value } as Partial<CampaignBrief>)} />
        )}
        <FieldError>{e ? tErr(e) : undefined}</FieldError>
        {opts.required && !e && flag(k as BriefKey) && <FieldHint className="text-warning-text">{flag(k as BriefKey)}</FieldHint>}
      </div>
    );
  };

  if (group === "experience")
    return (
      <div className="grid gap-5">
        {text("experience", { area: true, required: true, placeholder: t("s3.experiencePlaceholder") })}
        {text("mustShoot", { area: true, required: true, placeholder: t("s3.mustShootPlaceholder") })}
        <div className="grid gap-5 sm:grid-cols-2">
          {text("keyMessage", { area: true })}
          {text("avoid", { area: true })}
        </div>
      </div>
    );

  if (group === "deliverable")
    return (
      <div className="grid gap-5">
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-[1fr_1fr_110px]">
          <div>
            <Label htmlFor="b-platform">{t("s2.platform")}</Label>
            <Select id="b-platform" value={b.deliverable.platform} onChange={(e) => setB({ deliverable: { ...b.deliverable, platform: e.target.value as Platform } })}>
              {(["tiktok", "xiaohongshu", "instagram"] as Platform[]).map((p) => (
                <option key={p} value={p}>
                  {tTax(`platforms.${p}`)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="b-format">{t("s2.format")}</Label>
            <Select id="b-format" value={b.deliverable.format} onChange={(e) => setB({ deliverable: { ...b.deliverable, format: e.target.value as ContentFormat } })}>
              {(["short_video", "photo_post"] as ContentFormat[]).map((x) => (
                <option key={x} value={x}>
                  {tFmt(x)}
                </option>
              ))}
            </Select>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <Label htmlFor="b-deliverable">
              {t("s3.count")}
              {req}
            </Label>
            <Input id="b-deliverable" type="number" min={1} max={5} className="font-mono" value={b.deliverable.count || ""} onChange={(e) => setB({ deliverable: { ...b.deliverable, count: Math.max(0, Number(e.target.value) || 0) } })} />
          </div>
        </div>
        <div>
          <Label htmlFor="b-reward">{t("brief.reward")}</Label>
          {/* 优化3: no "creator quotes" option; a cash fee is a lowest–highest range (equal numbers = fixed). */}
          <div className={cn("grid gap-2", isCash(b.reward) ? "sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]" : "sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")}>
            <Select
              id="b-reward"
              value={isCash(b.reward) ? "fixed" : b.reward.type}
              onChange={(e) => {
                const v = e.target.value as RewardType;
                if (v === "fixed") {
                  const { min, max } = cashInputs(b.reward);
                  setB({ reward: cashFee(min, max) });
                } else setB({ reward: { type: v, item: b.reward.item, detail: b.reward.detail } });
              }}
            >
              {(["fixed", "experience", "none"] as RewardType[]).map((r) => (
                <option key={r} value={r}>
                  {r === "fixed" ? t("s3.cashFee") : t(`rewardType.${r}`)}
                </option>
              ))}
            </Select>
            {isCash(b.reward) &&
              (["min", "max"] as const).map((end) => {
                const cur = cashInputs(b.reward);
                return (
                  <div key={end} className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-faint">{t(end === "min" ? "s3.feeMinShort" : "s3.feeMaxShort")}</span>
                    <Input
                      aria-label={t(end === "min" ? "s3.feeMin" : "s3.feeMax")}
                      inputMode="numeric"
                      className="pl-[4.75rem] font-mono"
                      aria-invalid={!!feeErr}
                      value={cur[end] ?? ""}
                      onChange={(e) => {
                        const n = e.target.value ? Number(e.target.value.replace(/\D/g, "")) : undefined;
                        setB({ reward: cashFee(end === "min" ? n : cur.min, end === "max" ? n : cur.max) });
                      }}
                    />
                  </div>
                );
              })}
            {b.reward.type === "experience" && <Input aria-label={t("s3.item")} value={b.reward.item ?? ""} placeholder={t("s3.itemPlaceholder")} onChange={(e) => setB({ reward: { ...b.reward, item: e.target.value } })} />}
          </div>
          <FieldError>{feeErr ? tErr(feeErr) : undefined}</FieldError>
          <FieldHint>{t(`s3.rewardHint.${b.reward.type}`)}</FieldHint>
        </div>
      </div>
    );

  if (group === "visit")
    return (
      <div className="grid gap-5">
        {text("address", { required: true })}
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="min-w-0">
            <Label htmlFor="b-visitFrom">{t("brief.visitDates")}</Label>
            <div className="flex items-center gap-2">
              <Input id="b-visitFrom" type="date" className="min-w-0 px-2 font-mono sm:px-3" min={TODAY} value={b.visitFrom} onChange={(e) => setB({ visitFrom: e.target.value })} />
              <span className="text-ink-faint">–</span>
              <Input aria-label={t("brief.visitTo")} type="date" className="min-w-0 px-2 font-mono sm:px-3" min={b.visitFrom} value={b.visitTo} aria-invalid={!!errs.visitTo} onChange={(e) => setB({ visitTo: e.target.value })} />
            </div>
            <FieldError>{errs.visitTo ? tErr(errs.visitTo) : undefined}</FieldError>
          </div>
          {text("visitSlots", { required: true, placeholder: t("s3.slotsPlaceholder") })}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {(["draftDue", "publishDue"] as const).map((k) => (
            <div key={k}>
              <Label htmlFor={`b-${k}`}>
                {t(`brief.${k}`)}
                {req}
              </Label>
              <Input id={`b-${k}`} type="date" min={TODAY} className="font-mono" aria-invalid={!!errs[k]} value={b[k]} onChange={(e) => setB({ [k]: e.target.value })} />
              <FieldError>{errs[k] ? tErr(errs[k]!) : undefined}</FieldError>
              {!errs[k] && flag(k) && <FieldHint className="text-warning-text">{flag(k)}</FieldHint>}
            </div>
          ))}
        </div>
      </div>
    );

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {text("freedom", { area: true })}
      {text("references")}
      {text("contact", { placeholder: t("s3.contactPlaceholder") })}
      {text("privateFiles")}
      {text("publishWindow", { placeholder: t("s3.windowPlaceholder") })}
      {text("usage", { placeholder: t("s3.usagePlaceholder") })}
    </div>
  );
}

/** Dictation into a text box, with the browser's speech recognition. Shown disabled-with-a-note where unsupported. */
function VoiceButton({ onText, className }: { onText: (text: string) => void; className?: string }) {
  const t = useTranslations("wiz.s3");
  const locale = useLocale();
  const [on, setOn] = useState(false);
  const recRef = useRef<{ stop: () => void } | null>(null);

  const start = () => {
    type Rec = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> & { length: number } }) => void; onend: () => void; onerror: () => void };
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      toast.error(t("voiceUnsupported"));
      return;
    }
    const rec = new Ctor();
    rec.lang = locale === "zh" ? "zh-CN" : locale === "ms" ? "ms-MY" : "en-MY";
    rec.interimResults = false;
    rec.continuous = true;
    rec.onresult = (e) => {
      const last = e.results[e.results.length - 1];
      if (last?.[0]?.transcript) onText(last[0].transcript.trim());
    };
    rec.onend = () => setOn(false);
    rec.onerror = () => setOn(false);
    recRef.current = rec;
    rec.start();
    setOn(true);
  };

  return (
    <Button
      type="button"
      size="sm"
      variant={on ? "default" : "outline"}
      aria-pressed={on}
      onClick={() => (on ? recRef.current?.stop() : start())}
      className={cn("rounded-full bg-surface", on && "bg-sambal", className)}
    >
      {on ? <Square className="fill-current" /> : <Mic />}
      {on ? t("voiceStop") : t("voice")}
    </Button>
  );
}

function StepThree({ state, set, showErr }: { state: WizardState; set: Set; showErr: boolean }) {
  const t = useTranslations("wiz");
  const locale = useLocale();
  const tx = useText();
  const fileRef = useRef<HTMLInputElement>(null);
  const [showSource, setShowSource] = useState(false);
  const missing = briefMissing(state.brief);
  const manualGroups = ["experience", "deliverable", "visit"] as const;

  const [parsing, setParsing] = useState(false);
  // 整理并自动填表: Qwen reads the text (the label rules run first on the server and win where they
  // match); if the server can't be reached, the same rules run here so the button never dead-ends.
  const organise = async () => {
    setParsing(true);
    let r: { patch: Partial<CampaignBrief>; filled: BriefKey[]; title?: string; source: "ai" | "rules" };
    try {
      r = await parseBriefRemote(state.briefImport);
    } catch {
      r = { ...parseBriefText(state.briefImport), source: "rules" };
    }
    setParsing(false);
    const { patch, filled, title, source } = r;
    // Whatever was read goes into the form; the rest is highlighted for the merchant to fill (优化2).
    const brief = { ...state.brief, ...patch, deliverable: { ...state.brief.deliverable, ...patch.deliverable }, reward: patch.reward ?? state.brief.reward };
    set({ brief, briefFilled: filled, briefSource: "import", briefParsedBy: source, briefMode: "form", title: state.title || title || state.title });
    const left = briefMissing(brief).length;
    if (left) toast.message(t("s3.parsePartial", { filled: BRIEF_REQUIRED.length - left, left }));
    else toast.success(t("s3.parseAll"));
    window.scrollTo({ top: 0 });
  };

  if (state.briefMode === "entry") {
    return (
      <section className="max-w-[880px] rounded-card border border-line bg-surface p-4 md:p-5">
        <Label htmlFor="brief-import" className="sr-only">
          {t("s3.pasteTitle")}
        </Label>
        <div className="relative">
          <Textarea
            id="brief-import"
            rows={11}
            className="min-h-[260px] border-0 bg-surface-2/60 p-4 pb-14 text-[15px] leading-7 focus-visible:bg-surface"
            value={state.briefImport}
            onChange={(e) => set({ briefImport: e.target.value })}
            placeholder={t("s3.pastePlaceholder")}
          />
          {/* Voice input: speech is appended to the box; a model (千问 API) will tidy it into the form later. */}
          <VoiceButton className="absolute bottom-3 right-3" onText={(text) => set({ briefImport: state.briefImport ? `${state.briefImport.trimEnd()}
${text}` : text })} />
        </div>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1">
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) set({ briefImport: await file.text() });
                e.target.value = "";
              }}
            />
            <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
              <FileUp />
              {t("s3.import")}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => set({ briefImport: locale === "zh" ? SAMPLE_BRIEF_MISSING : SAMPLE_BRIEF_EN })}>
              <Sparkles />
              {t("s3.sample")}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => set({ briefMode: "manual", manualStep: 0, briefSource: "manual" })}>
              <ListOrdered />
              {t("s3.manualCta")}
            </Button>
          </div>
          <Button disabled={!state.briefImport.trim() || parsing} onClick={organise}>
            {parsing ? <Loader2 className="animate-spin" /> : <ListChecks />}
            {parsing ? t("s3.organising") : t("s3.organise")}
          </Button>
        </div>
      </section>
    );
  }

  if (state.briefMode === "manual") {
    const s = state.manualStep;
    return (
      <div className="max-w-[760px]">
        <ol className="mb-5 grid grid-cols-3 gap-2">
          {manualGroups.map((g, i) => (
            <li key={g} aria-current={i === s ? "step" : undefined} className="flex flex-col gap-2">
              <span className={cn("h-1 rounded-full", i <= s ? "bg-kopi" : "bg-line")} aria-hidden />
              <span className={cn("text-xs sm:text-sm", i === s ? "font-semibold text-ink" : "text-ink-muted")}>
                <span className="font-mono">{i + 1}</span> · {t(`s3.groups.${g}`)}
              </span>
            </li>
          ))}
        </ol>
        <section className="rounded-card border border-line bg-surface p-5 md:p-6">
          <h2 className="mb-5 text-h3 font-semibold text-ink">{t(`s3.groups.${manualGroups[s]}`)}</h2>
          <BriefFields state={state} set={set} group={manualGroups[s]} showErr={false} />
        </section>
        <p className="mt-3 text-xs text-ink-muted">{t("s3.manualFoot")}</p>
      </div>
    );
  }

  // Full form
  return (
    <div className="max-w-[880px]">
      <div className="flex flex-col gap-5">
        {state.briefSource && (
          <div className="rounded-card border border-line bg-surface px-4 py-3 text-sm">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-ink">
                {t(`s3.banner.${state.briefSource}`)}{" "}
                {state.briefSource === "import" && state.briefParsedBy && (
                  <span className={cn("mr-1 rounded-full px-2 py-0.5 text-[11px] font-medium", state.briefParsedBy === "ai" ? "bg-sambal-soft text-sambal-hover" : "bg-surface-2 text-ink-muted")}>
                    {t(`s3.parsedBy.${state.briefParsedBy}`)}
                  </span>
                )}
                <span className="text-ink-muted">{t("s3.banner.count", { filled: BRIEF_REQUIRED.length - missing.length, total: BRIEF_REQUIRED.length })}</span>
              </p>
              {state.briefSource === "import" && (
                <button type="button" onClick={() => setShowSource(!showSource)} aria-expanded={showSource} className="inline-flex min-h-8 items-center gap-1 text-xs font-medium text-kopi">
                  {t("s3.banner.source")}
                  <ChevronDown className={cn("size-3.5 transition-transform duration-fast", showSource && "rotate-180")} aria-hidden />
                </button>
              )}
            </div>
            {missing.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-ink-muted">{t("s3.banner.missing")}</span>
                {missing.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      const el = document.getElementById(`b-${k}`);
                      el?.scrollIntoView({ block: "center", behavior: "smooth" });
                      el?.focus({ preventScroll: true });
                    }}
                    className="rounded-full bg-sambal-soft px-2.5 py-1 text-xs font-medium text-sambal-hover hover:bg-sambal/15"
                  >
                    {t(`required.${k}`)}
                  </button>
                ))}
              </div>
            )}
            {showSource && <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap rounded-control bg-surface-2 p-3 font-mono text-xs leading-5 text-ink-muted">{state.briefImport}</pre>}
          </div>
        )}
        {(["experience", "deliverable", "visit", "confirmed"] as const).map((g, i) => (
          <section key={g} className="rounded-card border border-line bg-surface p-5 md:p-6">
            <h2 className="mb-1 flex items-baseline gap-2 text-h3 font-semibold text-ink">
              <span className="font-mono text-sm text-ink-faint">0{i + 1}</span>
              {t(`s3.groups.${g}`)}
            </h2>
            {g === "confirmed" && <p className="mb-4 text-xs text-ink-muted">{t("s3.confirmedHint")}</p>}
            <div className={g === "confirmed" ? "" : "mt-4"}>
              <BriefFields state={state} set={set} group={g} showErr={showErr} />
            </div>
          </section>
        ))}
        <button type="button" onClick={() => set({ briefMode: "entry" })} className="self-start text-sm text-ink-muted underline-offset-4 hover:text-ink hover:underline">
          {t("s3.restart")}
        </button>
      </div>
    </div>
  );
}

// ───────────────────────── Step 4 ─────────────────────────

function BillRow({ label, value, strong }: { label: React.ReactNode; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-end gap-2 py-0.5">
      <dt className={cn("min-w-0 truncate", strong ? "font-semibold text-ink" : "text-ink-muted")}>{label}</dt>
      <span className="leader" aria-hidden />
      <dd className={cn("shrink-0 text-right tabular-nums", strong ? "font-semibold text-ink" : "text-ink")}>{value}</dd>
    </div>
  );
}

function StepFour({ state, set, matchedCount, onSend }: { state: WizardState; set: Set; matchedCount: number; onSend: () => void }) {
  const t = useTranslations("wiz");
  const tx = useText();
  const locale = useLocale();
  const reward = useRewardLabel();
  const [drawer, setDrawer] = useState<string | null>(null);
  const b = state.brief;
  const target = state.scale === "custom" ? Number(state.customScale) || 0 : Number(state.scale);
  const sending = state.selected.length;
  const isFixed = b.reward.type === "fixed";
  const isQuote = b.reward.type === "creator_quote";
  const known = isFixed ? (b.reward.amount ?? 0) * sending : 0;
  const rangeText = `${formatRM(b.reward.min ?? 0)}–${formatRM(b.reward.amount ?? 0)}`;
  const pending = state.insights.filter((i) => i.unconfirmed).map((i) => tx(i.text));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex flex-col gap-5">
        <section className="rounded-card border border-line bg-surface p-5 md:p-6">
          <h2 className="text-h3 font-semibold text-ink">{t("s4.scale")}</h2>
          <p className="mt-1 text-xs text-ink-muted">{t("s4.scaleHint")}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Segmented
              value={state.scale}
              onChange={(v) => set({ scale: v })}
              options={[
                { value: "50", label: t("s4.people", { n: 50 }) },
                { value: "100", label: t("s4.people", { n: 100 }) },
                { value: "custom", label: t("s4.custom") },
              ]}
            />
            {state.scale === "custom" && (
              <Input aria-label={t("s4.custom")} inputMode="numeric" className="w-28 font-mono" value={state.customScale} placeholder="30" onChange={(e) => set({ customScale: e.target.value.replace(/\D/g, "") })} />
            )}
          </div>
          <dl className="mt-4 grid grid-cols-3 divide-x divide-line rounded-control border border-line text-center">
            {[
              { k: "target", v: target },
              { k: "matched", v: matchedCount },
              { k: "sending", v: sending },
            ].map((x) => (
              <div key={x.k} className="px-2 py-3">
                <dd className={cn("font-mono text-2xl font-medium tabular-nums", x.k === "sending" ? "text-sambal-hover" : "text-ink")}>{x.v}</dd>
                <dt className="text-xs text-ink-muted">{t(`s4.n.${x.k}`)}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-ink-muted">{t("s4.sendLater")}</p>
        </section>

        <section className="rounded-card border border-line bg-surface p-5 md:p-6">
          <h2 className="mb-4 text-h3 font-semibold text-ink">{t("s4.recipients", { n: sending })}</h2>
          {sending === 0 ? (
            <p className="text-sm text-ink-muted">{t("s4.noRecipients")}</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {state.selected.map((id) => {
                const cr = creators.find((x) => x.id === id);
                if (!cr) return null;
                return (
                  <li key={id} className="flex items-center gap-3 rounded-control border border-line px-3 py-2">
                    <img src={cr.avatar} alt="" className="size-8 rounded-full object-cover" />
                    <button type="button" onClick={() => setDrawer(id)} className="min-w-0 flex-1 truncate text-left text-sm text-ink hover:underline">
                      @{cr.handle}
                    </button>
                    <button type="button" aria-label={t("remove")} onClick={() => set({ selected: state.selected.filter((x) => x !== id) })} className="grid size-8 place-items-center rounded-sm text-ink-faint hover:text-ink">
                      <X className="size-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-5">
            <Label htmlFor="msg">{t("s4.message")}</Label>
            <Textarea id="msg" rows={4} value={state.message} onChange={(e) => set({ message: e.target.value })} />
          </div>
        </section>

        {pending.length > 0 && (
          <section className="rounded-card border border-warning/40 bg-warning/10 p-5">
            <p className="text-sm font-semibold text-warning-text">{t("s4.pending")}</p>
            <ul className="mt-1.5 text-sm text-ink">
              {pending.map((p) => (
                <li key={p}>· {p}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-ink-muted">{t("s4.pendingHint")}</p>
          </section>
        )}
      </div>

      {/* The bill: the order slip from step 1, now with prices, and the send button on it. */}
      <aside className="lg:sticky lg:top-[88px] lg:self-start">
        <div className="receipt-shadow">
          <div className="receipt-paper px-5 font-mono text-[13px]">
            <p className="text-center text-[11px] uppercase tracking-[0.2em] text-ink-faint">{t("s4.billHead")}</p>
            <p className="mt-1 text-center font-sans text-base font-semibold text-ink">{state.title || t("untitled")}</p>
            <p className="text-center text-xs text-ink-muted">
              {tx(currentStore.name)} · {formatDate(TODAY, locale, { year: "numeric", month: "short", day: "numeric" })}
            </p>
            <div className="rule-dashed my-3" />
            <dl>
              <BillRow label={t("s4.n.target")} value={t("s4.peopleShort", { n: target })} />
              <BillRow label={t("s4.n.matched")} value={t("s4.peopleShort", { n: matchedCount })} />
              <BillRow label={t("s4.n.sending")} value={t("s4.peopleShort", { n: sending })} strong />
            </dl>
            <div className="rule-dashed my-3" />
            <dl className="max-h-52 overflow-y-auto">
              {state.selected.map((id) => {
                const cr = creators.find((x) => x.id === id);
                return <BillRow key={id} label={`@${cr?.handle}`} value={isFixed ? formatRM(b.reward.amount ?? 0) : isQuote ? t("s4.toQuote", { range: rangeText }) : reward(b.reward)} />;
              })}
              {sending === 0 && <p className="py-1 text-ink-faint">{t("s4.noRecipients")}</p>}
            </dl>
            <div className="rule-dashed my-3" />
            <dl>
              <BillRow label={t("s4.rewardType")} value={t(`rewardType.${b.reward.type}`)} />
              <BillRow label={t("s4.knownTotal")} value={formatRM(known)} strong />
              {isQuote && <BillRow label={t("s4.awaitingQuotes")} value={t("s4.quoteCap", { n: sending, range: rangeText })} />}
              {isFixed && target > 0 && <BillRow label={t("s4.planTotal", { n: target })} value={formatRM((b.reward.amount ?? 0) * target)} />}
            </dl>
            <div className="rule-dashed my-3" />
            <dl className="text-xs">
              <BillRow label={t("s4.replyBy")} value={formatDate(addDays(TODAY, 3), locale)} />
              <BillRow label={t("brief.draftDue")} value={b.draftDue ? formatDate(b.draftDue, locale) : "—"} />
              <BillRow label={t("brief.publishDue")} value={b.publishDue ? formatDate(b.publishDue, locale) : "—"} />
            </dl>
            <p className="mt-3 font-sans text-[11px] text-ink-faint">{t("s4.offlineNote")}</p>
            <Button className="mt-4 w-full font-sans" size="lg" disabled={sending === 0} onClick={onSend}>
              <Send />
              {t("s4.send", { n: sending })}
            </Button>
          </div>
        </div>
      </aside>
      <CreatorDrawer creatorId={drawer} onClose={() => setDrawer(null)} />
    </div>
  );
}

// ───────────────────────── Wizard ─────────────────────────

export function CampaignWizard() {
  const t = useTranslations("wiz");
  const locale = useLocale();
  const tx = useText();
  const router = useRouter();
  const params = useSearchParams();
  const { activities, upsertActivity, sendInvites, ready } = useDemo();
  const { collapsed, setCollapsed } = useShell();
  const [state, setState] = useState<WizardState>(initialState);
  const [step, setStep] = useState<Step>(1);
  const [reached, setReached] = useState<Step>(1);
  const [generating, setGenerating] = useState(false);
  const [showErr, setShowErr] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const initRef = useRef(false);

  const set: Set = (p) => setState((s) => ({ ...s, ...p }));

  // Load a draft, or the homepage request (?q=).
  useEffect(() => {
    if (initRef.current || !ready) return;
    initRef.current = true;
    const draftId = params.get("draft");
    const draft = draftId ? activities.find((a) => a.id === draftId) : undefined;
    if (draft) {
      setState(fromActivity(draft, locale));
      const s = (draft.draftStep ?? 1) as Step;
      setStep(s);
      setReached(s);
      return;
    }
    const q = params.get("q");
    if (q) setState((s) => ({ ...s, goalText: q }));
  }, [params, activities, ready, locale]);

  // Give the three-column step room by collapsing the main nav.
  useEffect(() => {
    if (step === 2) setCollapsed(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  useEffect(() => () => setCollapsed(false), [setCollapsed]);

  const matchedCount = useMemo(() => matchForCampaign(state.filters, wizardTexts(state, tx)).length, [state, tx]);
  const errors = briefErrors(state.brief);

  const go = (s: Step) => {
    setStep(s);
    setReached((r) => (s > r ? s : r));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toActivity = (status: Activity["status"]): Activity => ({
    id: state.id,
    kind: "campaign",
    title: state.title.trim() || t("untitled"),
    storeId: currentStore.id,
    status,
    objective: state.objective,
    startDate: state.brief.visitFrom,
    endDate: state.brief.publishDue || addDays(TODAY, 21),
    createdAt: TODAY,
    coverImage: unsplash("1461023058943-07fcbe16d735"),
    brief: state.brief,
    insights: state.insights,
    keywords: state.keywords,
    personas: state.personas,
    filters: { ...state.filters, keywords: campaignKeywords(state.filters, wizardTexts(state, tx)) },
    candidates: state.selected,
    targetCount: state.scale === "custom" ? Number(state.customScale) || 0 : Number(state.scale),
    draftStep: step,
  });

  const saveAndExit = () => {
    upsertActivity(toActivity("draft"));
    toast.success(t("savedDraft"), { description: state.title || t("untitled") });
    router.push("/app/campaigns");
  };

  /**
   * brief → personas from the confirmed insights. Personas are only overwritten when there are none yet;
   * otherwise the new set waits as a proposal until the merchant confirms the replacement.
   */
  const refreshPersonas = async (insights: Insight[]) => {
    if (!insights.some((i) => !i.unconfirmed)) return;
    set({ personasBusy: true });
    try {
      const res = await generatePersonasRemote({ insights, storeCategory: STORE_CATEGORY, objective: state.objective, activityId: state.id });
      setState((s) => (s.personas.length ? { ...s, personaProposal: res.personas, personasBusy: false } : { ...s, personas: res.personas, personaProposal: null, personasBusy: false }));
    } catch (e) {
      set({ personasBusy: false });
      toast.error(t("s1.personasFailed"), { description: e instanceof Error ? e.message : undefined });
    }
  };

  const applyPersonas = (apply: boolean) => {
    const next = state.personaProposal;
    if (!apply || !next) return set({ personaProposal: null });
    set({ personas: next, personaProposal: null });
    // The merchant confirmed: write the replacement back to the saved activity, if there is one.
    savePersonasRemote(state.id, next).catch(() => undefined);
  };

  const generate = () => {
    setGenerating(true);
    const hasMaterial = state.materials.some((m) => m.status === "ok");
    const insights = generateInsights(hasMaterial);
    setTimeout(() => {
      setState((s) => ({
        ...s,
        insights,
        keywords: generateKeywords(hasMaterial),
        generated: true,
        title: s.title || t("s1.suggestedTitle"),
        filters: { ...s.filters, areas: s.targetAreas.length ? s.targetAreas : s.filters.areas },
      }));
      setGenerating(false);
      void refreshPersonas(insights);
    }, 1400);
  };

  const prefillBrief = () => {
    const pick = (g: Insight["group"]) => state.insights.filter((i) => i.group === g && !i.unconfirmed).map((i) => tx(i.text));
    const b = state.brief;
    set({
      brief: {
        ...b,
        keyMessage: b.keyMessage || pick("selling_point").join(locale === "zh" ? "；" : "; "),
        freedom: b.freedom || pick("angle").join(locale === "zh" ? "；" : "; "),
        references: b.references || state.referenceLink,
        contact: b.contact || tx({ zh: "店长 Amy · 012-345 6789", en: "Amy, store manager · 012-345 6789" }),
        privateFiles: b.privateFiles || state.materials.filter((m) => m.shareAfterConfirm && m.status === "ok").map((m) => m.name).join(", "),
      },
      message: state.message || t("s4.defaultMessage", { store: tx(currentStore.name), title: state.title || t("untitled") }),
    });
  };

  const send = () => {
    const activity = toActivity("active");
    upsertActivity({ ...activity, draftStep: undefined });
    const n = sendInvites(activity.id, state.selected, state.brief.reward, state.brief.visitSlots);
    setSent(n || state.selected.length);
    window.scrollTo({ top: 0 });
  };

  const next = () => {
    if (step === 1) return state.generated ? go(2) : undefined;
    if (step === 2) {
      prefillBrief();
      return go(3);
    }
    if (step === 3) {
      if (state.briefMode === "entry") return set({ briefMode: "manual", manualStep: 0, briefSource: "manual" });
      if (state.briefMode === "manual") {
        if (state.manualStep < 2) return set({ manualStep: (state.manualStep + 1) as 0 | 1 | 2 });
        return set({ briefMode: "form" });
      }
      const keys = Object.keys(errors);
      if (keys.length) {
        setShowErr(true);
        const el = document.getElementById(`b-${keys[0]}`);
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
        el?.focus({ preventScroll: true });
        toast.error(t("s3.fixErrors", { n: keys.length }));
        return;
      }
      return go(4);
    }
    return send();
  };

  const back = () => {
    if (step === 3 && state.briefMode === "manual" && state.manualStep > 0) return set({ manualStep: (state.manualStep - 1) as 0 | 1 | 2 });
    if (step === 3 && state.briefMode === "manual") return set({ briefMode: "entry" });
    if (step > 1) return go((step - 1) as Step);
    router.push("/app/campaigns");
  };

  const primaryLabel =
    step === 1
      ? t("s1.next")
      : step === 2
        ? t("s2.next")
        : step === 3
          ? state.briefMode === "entry"
            ? t("s3.manualCta")
            : state.briefMode === "manual"
              ? state.manualStep < 2
                ? t("s3.manualNext")
                : t("s3.toForm")
              : t("s3.next")
          : t("s4.send", { n: state.selected.length });

  if (sent !== null) {
    return (
      <div className="mx-auto flex max-w-[560px] flex-col items-center px-4 py-20 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-success-soft text-success">
          <Check className="size-7" aria-hidden />
        </span>
        <h1 className="mt-6 font-display text-[36px] leading-tight text-ink md:text-[44px]">{t("done.title", { n: sent })}</h1>
        <p className="mt-3 text-ink-muted">{t("done.body")}</p>
        <ul className="mt-6 flex -space-x-2">
          {state.selected.slice(0, 8).map((id) => {
            const cr = creators.find((x) => x.id === id);
            return cr ? <img key={id} src={cr.avatar} alt="" className="size-10 rounded-full border-2 border-canvas object-cover" /> : null;
          })}
        </ul>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild variant="outline">
            <Link href="/app">{t("done.orders")}</Link>
          </Button>
          <Button asChild>
            <Link href={`/app/campaigns/${state.id}?tab=progress`}>
              {t("done.view")}
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-32">
      <div className="sticky top-14 z-20 border-b border-line bg-canvas md:top-0">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 md:px-8">
          <Stepper step={step} reached={reached} onGo={go} />
          <Button variant="ghost" size="sm" onClick={saveAndExit} className="shrink-0 text-ink-muted">
            {t("saveExit")}
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-[1440px] px-4 md:px-8">
        <div className="pb-5 pt-6">
          <h1 className="font-display text-[28px] leading-tight text-ink md:text-h1">{t(`steps.s${step}`)}</h1>
          {step === 3 && state.briefMode === "entry" && <p className="mt-1 text-sm text-ink-muted">{t("steps.s3_entry")}</p>}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={`${step}-${step === 3 ? state.briefMode : ""}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease: EASE }}>
            {step === 1 && <StepOne state={state} set={set} generating={generating} onGenerate={generate} onPersonas={() => refreshPersonas(state.insights)} onApplyPersonas={applyPersonas} />}
            {step === 2 && <StepTwo state={state} set={set} />}
            {step === 3 && <StepThree state={state} set={set} showErr={showErr} />}
            {step === 4 && <StepFour state={state} set={set} matchedCount={matchedCount} onSend={send} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className={cn("fixed inset-x-0 bottom-[60px] z-20 border-t border-line bg-surface transition-[left] duration-slow md:bottom-0", collapsed ? "md:left-[72px]" : "md:left-[232px]")}>
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 md:px-8">
          <Button variant="ghost" onClick={back}>
            <ArrowLeft />
            {step > 1 || state.briefMode === "manual" ? t("prev") : t("cancel")}
          </Button>
          <div className="flex min-w-0 items-center gap-3">
            {step === 2 && <span className="hidden text-xs text-ink-muted sm:inline">{t("s2.selectedHint", { n: state.selected.length })}</span>}
            {step === 3 && state.briefMode === "form" && showErr && Object.keys(errors).length > 0 && (
              <span className="hidden items-center gap-1.5 text-xs text-danger md:flex">
                <AlertCircle className="size-3.5" aria-hidden />
                {t("s3.fixErrors", { n: Object.keys(errors).length })}
              </span>
            )}
            {!(step === 4) && !(step === 3 && state.briefMode === "entry") && !(step === 1 && !state.generated) && (
              <Button onClick={next} disabled={generating}>
                {primaryLabel}
                <ArrowRight />
              </Button>
            )}
            {step === 4 && (
              <Button onClick={next} disabled={state.selected.length === 0} className="lg:hidden">
                <Send />
                {primaryLabel}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
