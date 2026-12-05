"use client";

import { useState } from "react";
import { ArrowLeft, Check, ChevronRight, MapPin } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link, useRouter } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, ToggleChip } from "@/components/ui/form-controls";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { PlatformIcon } from "@/components/ai/platform-icon";
import { useCreator } from "./creator-shell";
import { useDemo } from "@/lib/demo/store";
import { withEdits } from "@/lib/demo/creator";
import { signOut } from "@/lib/demo/session";
import { areaById, areaName, fulfilmentRate, getProfile } from "@/lib/mock/merchant";
import { creatorOf, creators } from "@/lib/mock/creators";
import { formatCompact, formatRM } from "@/lib/utils";
import type { Category, Platform, TimeSlot } from "@/types";

/** 我的: how merchants see you, and the few settings a demo needs. */
export function Me() {
  const t = useTranslations("cr.me");
  const tTax = useTranslations("taxonomy");
  const locale = useLocale();
  const router = useRouter();
  const { creatorId } = useCreator();
  const { profileEdits, reset, ready } = useDemo();
  const [confirm, setConfirm] = useState<"reset" | "logout" | null>(null);
  if (!ready) return null;
  const creator = creatorOf(creatorId);
  const edits = profileEdits[creatorId];
  const profile = withEdits(getProfile(creatorId), edits);
  const rate = fulfilmentRate(profile);
  const cover = profile.recentWorks[0];
  const checks = [
    { key: "platforms", ok: creator.platforms.length > 0 },
    { key: "reach", ok: profile.reachAreas.length > 0 && profile.slots.length > 0 },
    { key: "quote", ok: (profile.quote?.min ?? 0) > 0 },
  ];

  return (
    <div>
      <div className="flex items-center gap-4">
        <img src={creator.avatar} alt="" className="size-14 rounded-full object-cover" />
        <div className="min-w-0">
          <h1 className="text-[19px] font-semibold text-ink">{creator.name}</h1>
          <p className="text-[13px] text-ink-muted">@{creator.handle}</p>
          <p className="mt-1 flex items-center gap-2 text-xs text-ink-muted">
            {creator.platforms.map((p) => (
              <PlatformIcon key={p} platform={p} className="size-3.5" />
            ))}
            <span className="inline-flex items-center gap-0.5">
              <MapPin className="size-3" aria-hidden />
              {areaName(profile.homeArea, locale)} · {tTax(`cities.${creator.city}`)}
            </span>
          </p>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-3 divide-x divide-line text-center">
        <div>
          <dd className="text-[19px] font-semibold tabular-nums text-ink">{creator.followers != null ? formatCompact(creator.followers, locale) : "—"}</dd>
          <dt className="text-xs text-ink-muted">{t("followers")}</dt>
        </div>
        <div>
          <dd className="text-[19px] font-semibold tabular-nums text-ink">{profile.engagement != null ? `${(profile.engagement * 100).toFixed(1)}%` : "—"}</dd>
          <dt className="text-xs text-ink-muted">{t("engagement")}</dt>
        </div>
        <div>
          <dd className="text-[19px] font-semibold tabular-nums text-ink">{profile.fulfilment ? `${profile.fulfilment.done}/${profile.fulfilment.due}` : "—"}</dd>
          <dt className="text-xs text-ink-muted">{rate !== undefined ? t("fulfilmentPct", { n: Math.round(rate * 100) }) : t("fulfilment")}</dt>
        </div>
      </dl>

      {/* The trust piece: exactly the card merchants scroll past when they pick creators. */}
      <section className="mt-7">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[13px] font-semibold text-ink">{t("asMerchantSees")}</h2>
          <Button asChild size="sm" variant="outline">
            <Link href="/creator/me/profile">{t("edit")}</Link>
          </Button>
        </div>
        <div className="mt-3 flex gap-3">
          <div className="relative w-[44%] shrink-0 overflow-hidden rounded-card">
            <img src={cover?.image ?? creator.avatar} alt="" className="aspect-[4/5] w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-kopi/85 to-transparent px-2 pb-2 pt-8 text-xs font-medium text-white">
              <img src={creator.avatar} alt="" className="size-5 rounded-full border border-white/60 object-cover" />
              <span className="truncate">@{creator.handle}</span>
            </span>
          </div>
          <div className="min-w-0 text-[13px]">
            <p className="font-semibold text-ink">{profile.quote ? `${formatRM(profile.quote.min)}+` : "—"}</p>
            <p className="mt-1 text-ink-muted">{profile.reachAreas.map((a) => areaName(a, locale)).join(" · ")}</p>
            <p className="mt-1 text-ink-muted">{profile.medianPlays != null ? t("medianLine", { plays: formatCompact(profile.medianPlays, locale) }) : "—"}</p>
            <p className="mt-3 text-xs text-ink-faint">{t("asMerchantSeesHint")}</p>
          </div>
        </div>
      </section>

      <section className="mt-7">
        <h2 className="text-[13px] font-semibold text-ink">{t("complete")}</h2>
        <ul className="mt-2 divide-y divide-line rounded-card border border-line bg-surface">
          {checks.map((c) => (
            <li key={c.key}>
              <Link href="/creator/me/profile" className="flex min-h-12 items-center justify-between gap-3 px-4 text-sm text-ink hover:bg-surface-2">
                <span className="flex items-center gap-2">
                  {c.ok ? <Check className="size-4 text-success" aria-hidden /> : <span className="size-4" aria-hidden />}
                  {t(`checks.${c.key}`)}
                </span>
                <span className="flex items-center gap-1 text-xs text-ink-muted">
                  {!c.ok && t("missing")}
                  <ChevronRight className="size-4" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-7">
        <h2 className="text-[13px] font-semibold text-ink">{t("settings")}</h2>
        <div className="mt-2 divide-y divide-line rounded-card border border-line bg-surface">
          <div className="flex min-h-12 items-center justify-between gap-3 px-4 text-sm text-ink">
            {t("language")}
            <LanguageSwitcher />
          </div>
          <button type="button" onClick={() => setConfirm("reset")} className="flex min-h-12 w-full items-center px-4 text-left text-sm text-ink hover:bg-surface-2">
            {t("reset")}
          </button>
          <button type="button" onClick={() => setConfirm("logout")} className="flex min-h-12 w-full items-center px-4 text-left text-sm text-ink-muted hover:bg-surface-2">
            {t("logout")}
          </button>
        </div>
      </section>

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent closeLabel={t("cancel")} className="max-w-[400px]">
          <DialogHeader>
            <DialogTitle>{confirm === "reset" ? t("resetTitle") : t("logoutTitle")}</DialogTitle>
            <DialogDescription>{confirm === "reset" ? t("resetBody") : t("logoutBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              {t("cancel")}
            </Button>
            <Button
              variant={confirm === "reset" ? "destructive" : "default"}
              onClick={() => {
                if (confirm === "reset") {
                  reset();
                  toast.success(t("resetDone"));
                  setConfirm(null);
                } else {
                  signOut();
                  router.replace("/login");
                }
              }}
            >
              {confirm === "reset" ? t("resetConfirm") : t("logout")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const SLOTS: TimeSlot[] = ["weekday_lunch", "weekday_evening", "weekend"];
const CATS: Category[] = ["cafe", "dessert", "restaurant", "beauty", "lifestyle"];

/** 编辑资料: two short sections, one save. Waits for the store so the form starts from saved edits. */
export function EditProfile() {
  const { ready } = useDemo();
  return ready ? <EditForm /> : null;
}

function EditForm() {
  const t = useTranslations("cr.profile");
  const tTax = useTranslations("taxonomy");
  const tSlot = useTranslations("creator.slot");
  const locale = useLocale();
  const router = useRouter();
  const { creatorId } = useCreator();
  const { profileEdits, saveProfile } = useDemo();
  const creator = creatorOf(creatorId);
  const base = withEdits(getProfile(creatorId), profileEdits[creatorId]);
  const [cats, setCats] = useState<Category[]>(profileEdits[creatorId]?.categories ?? creator.categories);
  const [reach, setReach] = useState<string[]>(base.reachAreas);
  const [slots, setSlots] = useState<TimeSlot[]>(base.slots);
  const [min, setMin] = useState(base.quote ? String(base.quote.min) : "");
  const [max, setMax] = useState(base.quote ? String(base.quote.max) : "");
  const [handles, setHandles] = useState<Partial<Record<Platform, string>>>(
    profileEdits[creatorId]?.handles ?? Object.fromEntries(creator.platforms.map((p) => [p, `@${creator.handle}`])),
  );
  const [dirty, setDirty] = useState(false);
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const touch = () => setDirty(true);
  const nearby = [...new Set(reach.flatMap((a) => areaById(a)?.nearby ?? []))].filter((a) => !reach.includes(a));

  return (
    <div>
      <Link href="/creator/me" className="-ml-2 inline-flex h-10 items-center gap-1 rounded-control px-2 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        {t("back")}
      </Link>
      <h1 className="mt-1 font-display text-[28px] leading-tight text-ink">{t("title")}</h1>
      {dirty && <p className="mt-1 text-[13px] text-warning-text">{t("unsaved")}</p>}

      <section className="mt-6">
        <h2 className="text-[13px] font-semibold text-ink">{t("account")}</h2>
        <div className="mt-3 flex flex-col gap-3">
          {(["tiktok", "xiaohongshu", "instagram"] as Platform[]).map((p) => {
            const connected = creator.platforms.includes(p) || !!handles[p];
            return (
              <div key={p}>
                <Label htmlFor={`h-${p}`} className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <PlatformIcon platform={p} className="size-4" />
                    {tTax(`platforms.${p}`)}
                  </span>
                  <span className={connected ? "text-xs font-semibold text-success" : "text-xs text-ink-faint"}>{connected ? t("connected") : t("notConnected")}</span>
                </Label>
                <Input
                  id={`h-${p}`}
                  value={handles[p] ?? ""}
                  placeholder="@"
                  onChange={(e) => {
                    setHandles({ ...handles, [p]: e.target.value });
                    touch();
                  }}
                />
              </div>
            );
          })}
        </div>
        <p className="mb-2 mt-4 text-sm font-medium text-ink">{t("categories")}</p>
        <div className="flex flex-wrap gap-2">
          {CATS.map((c) => (
            <ToggleChip key={c} selected={cats.includes(c)} onClick={() => (setCats(toggle(cats, c)), touch())}>
              {tTax(`categories.${c}`)}
            </ToggleChip>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-[13px] font-semibold text-ink">{t("visit")}</h2>
        <p className="mb-2 mt-3 text-sm font-medium text-ink">{t("reach")}</p>
        <div className="flex flex-wrap gap-2">
          {reach.map((a) => (
            <ToggleChip key={a} selected onClick={() => (setReach(toggle(reach, a)), touch())}>
              {areaName(a, locale)}
            </ToggleChip>
          ))}
        </div>
        {nearby.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs text-ink-muted">{t("alsoGo")}</span>
            {nearby.map((a) => (
              <ToggleChip key={a} selected={false} onClick={() => (setReach([...reach, a]), touch())}>
                {areaName(a, locale)}
              </ToggleChip>
            ))}
          </div>
        )}
        <p className="mb-2 mt-5 text-sm font-medium text-ink">{t("slots")}</p>
        <div className="flex flex-wrap gap-2">
          {SLOTS.map((s) => (
            <ToggleChip key={s} selected={slots.includes(s)} onClick={() => (setSlots(toggle(slots, s)), touch())}>
              {tSlot(s)}
            </ToggleChip>
          ))}
        </div>
        <p className="mb-2 mt-5 text-sm font-medium text-ink">{t("quote")}</p>
        <div className="flex items-center gap-2">
          {[
            [min, setMin, "min"],
            [max, setMax, "max"],
          ].map(([v, set, k], i) => (
            <div key={k as string} className="contents">
              {i === 1 && <span className="text-ink-faint">–</span>}
              <div className="relative flex-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint">RM</span>
                <Input
                  aria-label={t(k as "min" | "max")}
                  inputMode="numeric"
                  className="pl-11 tabular-nums"
                  value={v as string}
                  onChange={(e) => {
                    (set as (x: string) => void)(e.target.value.replace(/[^\d]/g, ""));
                    touch();
                  }}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-ink-muted">{t("reference")}</p>
      </section>

      <div className="sticky bottom-16 mt-8 border-t border-line bg-canvas py-3">
        <Button
          size="lg"
          className="w-full"
          onClick={() => {
            const lo = Number(min) || base.quote?.min || 0;
            saveProfile(creatorId, { categories: cats, reachAreas: reach, slots, handles, quote: { min: lo, max: Math.max(lo, Number(max) || lo) } });
            setDirty(false);
            toast.success(t("saved"));
            router.push("/creator/me");
          }}
        >
          {t("save")}
        </Button>
      </div>
    </div>
  );
}
