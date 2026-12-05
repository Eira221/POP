"use client";

import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { AIInput, type AIInputHandle } from "@/components/ai/ai-input";
import { useBriefChips } from "@/components/ai/brief-chips";
import { Button } from "@/components/ui/button";
import { generatePackagesSync, matchCreatorsSync, parseBriefSync } from "@/lib/mock/ai";
import { creators } from "@/lib/mock/creators";
import { getProfile } from "@/lib/mock/merchant";
import type { Work } from "@/types";

/** Real food bloggers from the keyword library (no test account, no non-food or sample-less ones). */
const HERO_POOL = creators.filter((c) => {
  const f = getProfile(c.id).flags;
  return !f.nonFood && !f.noSample && !f.test;
});
import { cn, EASE, formatCompact, formatRM } from "@/lib/utils";

const LETTERS = ["A", "B", "C"] as const;

/** The order slip and the A/B/C set-menu board that "print" from the request. */
function Ticket({ text, printed, no }: { text: string; printed: boolean; no: number }) {
  const t = useTranslations("hero");
  const tBrief = useTranslations("brief.fields");
  const locale = useLocale();
  const reduce = useReducedMotion();
  const play = printed && !reduce;

  const { brief, matches, packages } = useMemo(() => {
    const brief = parseBriefSync(text);
    const matches = matchCreatorsSync(brief, HERO_POOL).slice(0, 8);
    return { brief, matches, packages: generatePackagesSync(brief.id, matches) };
  }, [text]);
  const rows = useBriefChips(brief);
  const lineDelay = (i: number) => (play ? 0.42 + i * 0.04 : 0);

  return (
    <div>
      {/* The slip */}
      <motion.div
        initial={play ? { clipPath: "inset(0 0 100% 0)", y: -12 } : false}
        animate={{ clipPath: "inset(0 0 0% 0)", y: 0 }}
        transition={{ duration: 0.42, ease: EASE }}
        className="receipt-shadow relative z-0 mx-auto w-[92%]"
      >
        <div className="receipt-paper px-5 font-mono text-[13px] md:px-6">
          <div className="flex items-baseline justify-between text-[11px] uppercase tracking-[0.16em] text-ink-faint">
            <span>{t("ticket.head")}</span>
            <span>No. {String(no).padStart(4, "0")}</span>
          </div>
          <p className="mt-2 line-clamp-2 font-sans text-sm text-ink-muted">“{text}”</p>
          <div className="rule-dashed my-3" />
          <dl>
            {rows.map((r, i) => (
              <motion.div
                key={r.field}
                initial={play ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                transition={{ delay: lineDelay(i), duration: 0.16 }}
                className="flex items-end gap-2 py-0.5"
              >
                <dt className="shrink-0 text-ink-muted">{tBrief(r.field)}</dt>
                <span className="leader" aria-hidden />
                <dd className="max-w-[60%] truncate text-right text-ink">{r.value}</dd>
              </motion.div>
            ))}
          </dl>
          <div className="rule-dashed my-3" />
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-ink-faint">{t("ticket.matched")}</p>
              <p className="text-2xl font-medium tabular-nums text-ink">{t("ticket.people", { n: matches.length })}</p>
            </div>
            <motion.span
              initial={play ? { opacity: 0, scale: 1.12 } : false}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: lineDelay(rows.length) + 0.08, duration: 0.16, ease: EASE }}
              className="grid size-[72px] -rotate-[10deg] place-items-center rounded-full border-2 border-sambal text-center font-sans text-[11px] font-bold leading-tight text-sambal"
              aria-label={t("ticket.stamp")}
            >
              <span>
                {t("ticket.stampTop")}
                <br />
                <span className="font-display text-base">{t("ticket.stampMain")}</span>
              </span>
            </motion.span>
          </div>
        </div>
      </motion.div>

      {/* The set-menu board */}
      <motion.div
        initial={play ? { opacity: 0, y: 12 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: play ? lineDelay(rows.length) + 0.3 : 0, duration: 0.32, ease: EASE }}
        className="relative -mt-3 rounded-card bg-sambal p-4 text-white md:p-5"
      >
        <p className="font-display text-lg">{t("menu.title")}</p>
        <ul className="mt-2 divide-y divide-white/20">
          {packages.map((pkg, i) => {
            const best = pkg.tier === "balanced";
            return (
              <li key={pkg.id} className="flex items-center gap-3 py-3">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full font-display text-lg", best ? "bg-mint text-kopi" : "bg-white text-sambal")}>{LETTERS[i]}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-semibold">
                    {t(`menu.tiers.${pkg.tier}`)}
                    {best && <span className="rounded-full bg-mint px-2 py-px text-[11px] font-bold text-kopi">{t("menu.best")}</span>}
                  </p>
                  <p className="truncate text-xs text-white/85">
                    {pkg.estReach > 0 ? t("menu.line", { n: pkg.creators.length, reach: formatCompact(pkg.estReach, locale) }) : t("menu.lineNoReach", { n: pkg.creators.length })}
                  </p>
                </div>
                <div className="hidden -space-x-2 sm:flex">
                  {pkg.creators.slice(0, 3).map((c) => (
                    <img key={c.id} src={c.avatar} alt="" className="size-8 rounded-full border-2 border-sambal object-cover" />
                  ))}
                </div>
                <p className="w-[84px] shrink-0 text-right font-mono text-base font-medium tabular-nums">{pkg.totalPrice > 0 ? formatRM(pkg.totalPrice) : <span className="font-sans text-xs">{t("menu.quoteLater")}</span>}</p>
              </li>
            );
          })}
        </ul>
      </motion.div>
    </div>
  );
}

export function Hero() {
  const t = useTranslations("hero");
  const locale = useLocale();
  // Stable per language, so the typewriter doesn't restart on every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const examples = useMemo(() => t.raw("examples") as string[], [locale]);
  const [run, setRun] = useState<{ id: number; text: string } | null>(null);
  const inputRef = useRef<AIInputHandle>(null);
  const ticketRef = useRef<HTMLDivElement>(null);

  const start = (text: string) => {
    setRun({ id: Date.now(), text });
    // On small screens the slip prints below the fold: bring it up.
    requestAnimationFrame(() => {
      const el = ticketRef.current;
      if (el && window.innerWidth < 1024) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: "smooth" });
    });
  };

  // Only the test creator has work photos (the library has none), so the strip shows hers.
  const works = useMemo(() => ["mia.tandian"], []);

  return (
    <section className="relative overflow-hidden pb-16 pt-24 md:pb-24 md:pt-32">
      <div className="container grid items-start gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-16">
        <div className="lg:pt-6">
<h1 className="text-balance font-display text-display text-ink">
            {t.rich("title", { em: (chunks) => <span className="text-sambal">{chunks}</span> })}
          </h1>
          <p className="mt-5 max-w-[520px] text-base text-ink-muted md:text-lg">{t("subtitle")}</p>

          <div className="mt-8 max-w-[620px] md:mt-10">
            <AIInput ref={inputRef} key={locale} examples={examples} onSubmit={start} label={t("inputLabel")} submitLabel={t("submit")} />
          </div>

          <HeroWorks handles={works} />
        </div>

        <div ref={ticketRef} className="relative mx-auto w-full max-w-[440px] scroll-mt-20" aria-live="polite">
          {/* The ticket slot the slip prints from */}
          <div className="relative z-10 mx-auto flex h-5 items-center justify-center rounded-control bg-kopi shadow-paper">
            <span className="h-1 w-[88%] rounded-full bg-black/40" aria-hidden />
          </div>
          <div className="-mt-1">
            <Ticket key={run?.id ?? "sample"} text={run?.text ?? examples[0]} printed={!!run} no={run ? 143 : 142} />
          </div>
          <div className="mt-5 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
            {run ? (
              <>
                <Button asChild size="lg">
                  <Link href={{ pathname: "/app/brief/new", query: { q: run.text } }}>
                    {t("demo.seeFullPlan")}
                    <ArrowRight />
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  className="text-ink-muted"
                  onClick={() => {
                    setRun(null);
                    inputRef.current?.clear();
                    inputRef.current?.focus();
                  }}
                >
                  <RotateCcw />
                  {t("demo.tryAnother")}
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Real food shots from local creators: the product is the people and their work. */
function HeroWorks({ handles }: { handles: string[] }) {
  const list = useMemo(
    () =>
      {
        // Three works with distinct photos, from the given creators in turn.
        const used = new Set<string>();
        const out: { c: (typeof creators)[number]; w: Work }[] = [];
        for (const h of handles) {
          const c = creators.find((x) => x.handle === h);
          if (!c) continue;
          for (const w of getProfile(c.id).recentWorks) {
            if (out.length >= 3) break;
            if (used.has(w.image)) continue;
            used.add(w.image);
            out.push({ c, w });
          }
        }
        return out;
      },
    [handles],
  );
  return (
    <div className="mt-10 md:mt-12">
      <ul className="grid max-w-[620px] grid-cols-3 gap-2 md:gap-3">
        {list.map(({ c, w }) => (
          <li key={w.id} className="relative overflow-hidden rounded-control">
            <img src={w.image} alt="" className="aspect-[4/5] w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-kopi/85 to-transparent px-2 pb-2 pt-8 text-[11px] font-medium text-white md:text-xs">
              <img src={c.avatar} alt="" className="size-5 rounded-full border border-white/60 object-cover" />
              <span className="truncate">@{c.handle}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
