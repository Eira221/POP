"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import { Check, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { creators } from "@/lib/mock/creators";
import { getProfile } from "@/lib/mock/merchant";
import { VOCAB, scoreProfile } from "@/lib/domain/keywords";
import { useText } from "@/lib/demo/text";
import { PlatformIcon } from "@/components/ai/platform-icon";
import { cn, EASE, formatCompact } from "@/lib/utils";

// The auth pages' right panel (优化2, after sojet.com.au): a dark product surface that runs the real
// match on a sample brief. The creators, keywords, views and counts are the library's own; nothing here
// is decorative. One loop is ~10 s; reduced motion shows the finished state, still.

const BRIEF_WORDS = ["咖啡", "咖啡烘焙店", "甜品冰品"];
const STAGES = ["matched", "invited", "visited", "published"] as const;
const LOOP_MS = 10_000;

function useCountUp(to: number, run: boolean, duration = 1.2) {
  const [n, setN] = useState(run ? 0 : to);
  useEffect(() => {
    if (!run) return setN(to);
    const c = animate(0, to, { duration, ease: [0.23, 1, 0.32, 1], onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [to, run, duration]);
  return n;
}

export function AuthShowcase() {
  const t = useTranslations("auth.showcase");
  const tx = useText();
  const locale = useLocale();
  const reduce = useReducedMotion();

  // Real numbers from the library (the test account is not counted).
  const library = creators.filter((c) => c.id !== "mia");
  const regions = new Set(library.flatMap((c) => getProfile(c.id).regions)).size;
  // The three best matches for a café brief in Kuala Lumpur, ranked by the same keyword scoring the app uses.
  const picks = useMemo(
    () =>
      library
        .map((c) => ({ c, p: getProfile(c.id), s: scoreProfile(getProfile(c.id), BRIEF_WORDS) }))
        .filter((x) => x.s.hits.length && x.p.regions.includes("kl") && x.c.avatar && !x.c.avatar.startsWith("data:") && x.p.avgPlays)
        .sort((a, b) => b.s.score - a.s.score)
        .slice(0, 3),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // tick: 0 scanning → 1..3 rows appear → stages advance → loop.
  const [tick, setTick] = useState(reduce ? 99 : 0);
  const [loop, setLoop] = useState(0);
  useEffect(() => {
    if (reduce) return setTick(99);
    setTick(0);
    const timers = [900, 1500, 2100, 3400, 4700, 6000].map((ms, i) => setTimeout(() => setTick(i + 1), ms));
    const again = setTimeout(() => setLoop((l) => l + 1), LOOP_MS);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(again);
    };
  }, [loop, reduce]);

  const scanned = useCountUp(library.length, !reduce && tick === 0, 0.9);
  const shownScanned = tick === 0 ? scanned : library.length;
  const statCreators = useCountUp(library.length, !reduce);
  const statWords = useCountUp(VOCAB.length, !reduce);
  const statRegions = useCountUp(regions, !reduce);

  // Stages advance at ticks 4–6; each row trails the one above by a step, so the three show different states.
  const stageOf = (row: number) => STAGES[Math.max(0, Math.min(3, (tick >= 99 ? 6 : tick) - 3 - row))];

  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-night p-10 text-white xl:p-14">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-white/55">{t("eyebrow")}</p>
        <h2 className="mt-4 max-w-[30ch] font-display text-[34px] leading-[1.12] !font-medium xl:text-[40px]">{t("title")}</h2>
      </div>

      {/* The console */}
      <div className="my-10 rounded-[14px] border border-white/10 bg-white/[0.04] p-5" aria-hidden>
        <div className="flex items-center gap-2 font-mono text-[12px] text-white/70">
          <Search className="size-3.5" />
          <span className="truncate">
            {t("brief")} · {BRIEF_WORDS.map((w) => tx(w)).join(" · ")} · {locale === "zh" ? "吉隆坡" : "Kuala Lumpur"}
          </span>
        </div>
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/10">
          <motion.div
            key={loop}
            className="h-full origin-left rounded-full bg-mint"
            initial={{ scaleX: reduce ? 1 : 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: reduce ? 0 : 0.9, ease: EASE }}
          />
        </div>
        <p className="mt-2 flex justify-between font-mono text-[11px] tabular-nums text-white/55">
          <span>{t("scanned", { n: shownScanned, total: library.length })}</span>
          <span>{tick >= 1 ? t("found", { n: picks.length }) : "…"}</span>
        </p>

        <ul className="mt-4 flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {picks.map(({ c, p, s }, i) =>
              tick >= i + 1 ? (
                <motion.li
                  key={`${loop}-${c.id}`}
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className="flex items-center gap-3 rounded-[10px] bg-white/[0.06] px-3 py-2.5"
                >
                  <img src={c.avatar} alt="" className="size-9 shrink-0 rounded-full object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                      {c.name}
                      <PlatformIcon platform={c.platforms[0]} className="size-3 shrink-0 text-white/50" />
                    </p>
                    <p className="truncate text-[11px] text-white/55">
                      {s.hits
                        .slice(0, 2)
                        .map((h) => tx(h.keyword))
                        .join(" · ")}
                      {p.avgPlays ? ` · ${t("views", { n: formatCompact(p.avgPlays, locale) })}` : ""}
                    </p>
                  </div>
                  <StagePill stage={stageOf(i)} label={t(`stage.${stageOf(i)}`)} reduce={!!reduce} />
                </motion.li>
              ) : null,
            )}
          </AnimatePresence>
        </ul>
      </div>

      {/* Library numbers */}
      <dl className="grid grid-cols-3 gap-6 border-t border-white/10 pt-6">
        {(
          [
            [statCreators, t("statCreators")],
            [statWords, t("statKeywords")],
            [statRegions, t("statRegions")],
          ] as const
        ).map(([n, label]) => (
          <div key={label}>
            <dt className="sr-only">{label}</dt>
            <dd className="font-display text-[32px] font-medium leading-none tabular-nums">{n}</dd>
            <p className="mt-2 text-xs text-white/55">{label}</p>
          </div>
        ))}
      </dl>
    </div>
  );
}

function StagePill({ stage, label, reduce }: { stage: (typeof STAGES)[number]; label: string; reduce: boolean }) {
  const done = stage === "published";
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={stage}
        initial={reduce ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.2, ease: EASE }}
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em]",
          done ? "bg-mint text-night" : "bg-white/10 text-white/80",
        )}
      >
        {done && <Check className="size-3" />}
        {label}
      </motion.span>
    </AnimatePresence>
  );
}
