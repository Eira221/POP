"use client";

import { useState } from "react";
import { ExternalLink, MapPin, MessageCircle } from "lucide-react";
import { Link } from "@/i18n/routing";
import { useLocale, useTranslations } from "next-intl";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { PlatformIcon } from "@/components/ai/platform-icon";
import { areaName, getProfile, fulfilmentRate } from "@/lib/mock/merchant";
import { creators } from "@/lib/mock/creators";
import { formatDate, useText } from "@/lib/demo/text";
import { cn, formatCompact, formatRM } from "@/lib/utils";
import { KEYWORD_CATEGORIES } from "@/lib/domain/keywords";
import type { CreatorProfile as CreatorProfileT } from "@/types";

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-control border border-line bg-surface p-3">
      <p className="text-xs text-ink-faint">{label}</p>
      <p className="mt-1 font-mono text-lg font-medium tabular-nums text-ink">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-ink-faint">{hint}</p>}
    </div>
  );
}

/** Keywords by category, each with the library's evidence one tap away. Matched words are highlighted. */
function KeywordGroups({ profile, matched }: { profile: CreatorProfileT; matched?: string[] }) {
  const t = useTranslations("creator");
  const tK = useTranslations("taxonomy.kwCategories");
  const tx = useText();
  const [open, setOpen] = useState<string | null>(null);
  const groups = KEYWORD_CATEGORIES.filter((c) => c !== "地区" && profile.keywords[c]?.length);
  if (!groups.length) return <p className="text-sm text-ink-faint">{t("noKeywords")}</p>;
  const evidence = (k: string) => profile.evidence.filter(([kw]) => kw === k).map(([, text]) => text);
  return (
    <dl className="flex flex-col gap-3">
      {groups.map((c) => (
        <div key={c}>
          <dt className="mb-1.5 text-xs text-ink-faint">{tK(c)}</dt>
          <dd className="flex flex-wrap gap-1.5">
            {profile.keywords[c]!.map((k) => {
              const hit = matched?.includes(k);
              const id = `${c}:${k}`;
              return (
                <button
                  key={k}
                  type="button"
                  aria-expanded={open === id}
                  onClick={() => setOpen(open === id ? null : id)}
                  className={cn(
                    "inline-flex min-h-7 items-center rounded-full border px-2.5 text-xs transition-colors duration-fast",
                    hit ? "border-kopi bg-kopi text-white" : "border-line bg-surface text-ink hover:border-ink-faint",
                  )}
                >
                  {tx(k)}
                </button>
              );
            })}
          </dd>
          {groups.includes(c) && open?.startsWith(`${c}:`) && (
            <div className="mt-2 rounded-control bg-surface-2 px-3 py-2 text-xs text-ink-muted">
              <p className="mb-1 font-medium text-ink">{t("evidenceFor", { k: tx(open.slice(c.length + 1)) })}</p>
              {evidence(open.slice(c.length + 1)).map((e, i) => (
                <p key={i} className="mt-0.5">{tx(e)}</p>
              ))}
              {!evidence(open.slice(c.length + 1)).length && <p>{t("noData")}</p>}
            </div>
          )}
        </div>
      ))}
    </dl>
  );
}

/** Creator details body: used inline (wizard step 2, task applications) and inside the drawer. */
export function CreatorProfile({ creatorId, titleAs = "h2", matched }: { creatorId: string; titleAs?: "h2" | "sheet"; matched?: string[] }) {
  const t = useTranslations("creator");
  const tTax = useTranslations("taxonomy");
  const locale = useLocale();
  const tx = useText();
  const creator = creators.find((c) => c.id === creatorId);
  const profile = getProfile(creatorId);
  if (!creator || !profile) return null;
  const rate = fulfilmentRate(profile);
  const none = t("noData");
  const Title = titleAs === "sheet" ? SheetTitle : "h2";
  const Desc = titleAs === "sheet" ? SheetDescription : "p";
  const reach = profile.reachAreas.length ? profile.reachAreas.map((a) => areaName(a, locale)).join(" · ") : t("regionUnknown");
  const flags = (Object.keys(profile.flags) as (keyof CreatorProfileT["flags"])[]).filter((f) => profile.flags[f]);

  return (
    <>
      <div className="border-b border-line bg-surface p-5 pr-14 md:p-6 md:pr-16">
        <div className="flex items-center gap-4">
          <img src={creator.avatar} alt="" className="size-14 rounded-full object-cover" />
          <div className="min-w-0">
            <Title className="truncate text-h3 font-semibold text-ink">{creator.name}</Title>
            <Desc className="truncate text-sm text-ink-muted">@{creator.handle}</Desc>
            <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              {t("reach", { areas: reach })}
            </p>
          </div>
        </div>
        <p className="mt-4 text-sm text-ink-muted">{tx(creator.bio)}</p>
        {(flags.length > 0 || profile.note) && (
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
            {flags.map((f) => (
              <span key={f} className="rounded-full bg-warning/15 px-2 py-0.5 font-medium text-warning-text">{t(`flags.${f}`)}</span>
            ))}
            {profile.note && <span className="text-ink-muted">{tx(profile.note)}</span>}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {/* 私信: opens this creator's thread in 消息. */}
          <Link
            href={`/app/messages?c=${creator.id}`}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-kopi px-3.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-kopi-hover"
          >
            <MessageCircle className="size-3.5" aria-hidden />
            {t("message")}
          </Link>
          {profile.social.map((s) => (
            <a
              key={s.platform}
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-ink transition-colors hover:border-ink-faint"
            >
              <PlatformIcon platform={s.platform} className="size-3.5" />
              {tTax(`platforms.${s.platform}`)}
              <ExternalLink className="size-3 text-ink-faint" aria-hidden />
            </a>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-7 p-5 md:p-6">
        <section>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">{t("keywords")}</h3>
            <p className="text-[11px] text-ink-faint">{profile.covers ? t("keywordsSource", { n: profile.covers }) : t("keywordsSourceShort")}</p>
          </div>
          <KeywordGroups profile={profile} matched={matched} />
        </section>

        <section>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">{t("basics")}</h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-ink-faint">{t("quote")}</dt>
              <dd className="font-mono tabular-nums text-ink">{profile.quote ? `${formatRM(profile.quote.min)}–${profile.quote.max.toLocaleString("en-MY")}` : none}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">{t("languages")}</dt>
              <dd className="text-ink">{profile.languages.length ? profile.languages.map((l) => t(`lang.${l}`)).join(" · ") : none}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">{t("avgViews")}</dt>
              <dd className="font-mono tabular-nums text-ink">{profile.avgPlays != null ? formatCompact(profile.avgPlays, locale) : none}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">{t("avgEngagementRate")}</dt>
              <dd className="font-mono tabular-nums text-ink">{profile.engagement != null ? `${(profile.engagement * 100).toFixed(1)}%` : none}</dd>
            </div>
          </dl>
        </section>

        <section>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">{t("track")}</h3>
          <div className="grid grid-cols-3 gap-2">
            <Stat
              label={t("fulfilment")}
              value={profile.fulfilment ? `${profile.fulfilment.done}/${profile.fulfilment.due}` : none}
              hint={rate !== undefined ? `${Math.round(rate * 100)}%` : undefined}
            />
            <Stat label={t("visits")} value={profile.visitsInArea || none} hint={profile.visitsInArea && profile.homeArea ? areaName(profile.homeArea, locale) : undefined} />
            <Stat label={t("trackedVisits")} value={profile.trackedVisits ?? none} hint={profile.trackedVisits ? t("trackedSource") : undefined} />
          </div>
          {profile.history.length > 0 ? (
            <ul className="mt-3 flex flex-col gap-2">
              {profile.history.map((h, i) => (
                <li key={i} className="flex items-start justify-between gap-3 rounded-control bg-surface-2 px-3 py-2 text-sm">
                  <span>
                    <span className="font-medium text-ink">{h.store}</span>
                    <span className="block text-xs text-ink-muted">{tx(h.result)}</span>
                  </span>
                  <span className="shrink-0 text-xs text-ink-faint">{formatDate(h.date, locale)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-faint">{t("noHistory")}</p>
          )}
        </section>
      </div>
    </>
  );
}

/** Creator details in a side sheet. */
export function CreatorDrawer({
  creatorId,
  onClose,
  footer,
}: {
  creatorId: string | null;
  onClose: () => void;
  /** Context-specific actions, e.g. "add to the invite list". */
  footer?: (creatorId: string) => React.ReactNode;
}) {
  const t = useTranslations("creator");
  return (
    <Sheet open={!!creatorId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent closeLabel={t("close")}>
        {creatorId && (
          <>
            <CreatorProfile creatorId={creatorId} titleAs="sheet" />
            {footer && <div className="sticky bottom-0 mt-auto border-t border-line bg-surface p-4">{footer(creatorId)}</div>}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
