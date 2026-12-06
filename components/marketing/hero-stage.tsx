"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Eye, Heart, MapPin } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { creators } from "@/lib/mock/creators";
import { currentStore, getProfile } from "@/lib/mock/merchant";
import { useText } from "@/lib/demo/text";
import { cn, EASE, formatCompact } from "@/lib/utils";

// Home hero, right half (优化, chosen by Eira 2026-12-06): a light stage like the login page, with real Malaysian
// food creators from the library caught mid-visit. Every photo is the creator's own profile picture,
// picked because it shows them at a table or café; names, keywords and views are library data.
// One beat = one visit: matched → filming (front phone, REC) → published (back phone, views count up).

/** Creators whose own photo is a café or food scene: they fill the phone screens. */
const SCENES = ["b094", "b061", "b095", "b075", "b071", "b083", "b096", "b047"];
/** Faces for the "matched" card. */
const FACES = ["b086", "b051", "b063", "b092", "b065"];
const BEAT_MS = 4200;
const STEPS = ["matched", "filming", "published"] as const;

type Scene = { id: string; name: string; avatar: string; words: string[]; views?: number };

export function HeroStage() {
  const t = useTranslations("hero.stage");
  const tx = useText();
  const locale = useLocale();
  const reduce = !!useReducedMotion();

  const scenes = useMemo<Scene[]>(
    () =>
      SCENES.map((id) => creators.find((c) => c.id === id))
        .filter((c): c is NonNullable<typeof c> => !!c)
        .map((c) => {
          const p = getProfile(c.id);
          return { id: c.id, name: c.name, avatar: c.avatar, words: [...(p.keywords["菜品与菜系"] ?? []), ...(p.keywords["店面类型"] ?? [])].slice(0, 2), views: p.avgPlays };
        }),
    [],
  );
  const faces = useMemo(() => FACES.map((id) => creators.find((c) => c.id === id)).filter(Boolean) as typeof creators, []);

  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setBeat((b) => b + 1), BEAT_MS);
    return () => clearInterval(id);
  }, [reduce]);

  const now = scenes[beat % scenes.length];
  const prev = scenes[(beat + scenes.length - 1) % scenes.length];
  const step = reduce ? 2 : beat % 3;

  return (
    <div className="relative mx-auto aspect-[5/6] w-full max-w-[520px] overflow-hidden rounded-[24px] border border-line bg-surface-2">
      {/* Fine grid, faded toward the edges (same device as the login page) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(oklch(var(--fg)/0.06)_1px,transparent_1px),linear-gradient(90deg,oklch(var(--fg)/0.06)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_50%,black,transparent)]"
      />

      {/* The visit, step by step */}
      <ol className="absolute inset-x-6 top-5 z-30 grid grid-cols-3 gap-2" aria-hidden>
        {STEPS.map((s, i) => (
          <li key={s}>
            <div className="h-1 overflow-hidden rounded-full bg-ink/10">
              <motion.div
                key={`${beat}-${s}`}
                className="h-full origin-left rounded-full bg-sambal"
                initial={{ scaleX: i < step || reduce ? 1 : 0 }}
                animate={{ scaleX: i <= step ? 1 : 0 }}
                transition={{ duration: i === step && !reduce ? BEAT_MS / 1000 - 0.4 : 0, ease: "linear" }}
              />
            </div>
            <p className={cn("mt-1.5 text-[11px] font-medium transition-colors", i <= step ? "text-ink" : "text-ink-faint")}>{t(`steps.${s}`)}</p>
          </li>
        ))}
      </ol>

      {/* Back phone: the last visit, now a published post */}
      <motion.div
        aria-hidden
        className="absolute left-[8%] top-[16%] z-10 w-[36%]"
        initial={false}
        animate={reduce ? { rotate: -8 } : { rotate: -8, y: [0, -10, 0] }}
        transition={{ y: { duration: 7, repeat: Infinity, ease: "easeInOut" } }}
      >
        <Phone>
          <Shot scene={prev} reduce={reduce} />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-night/90 via-night/40 to-transparent px-2.5 pb-3 pt-12 text-white">
            <p className="truncate text-[11px] font-semibold">{prev.name}</p>
            <p className="mt-0.5 truncate text-[10px] text-white/75">{prev.words.map((w) => `#${tx(w)}`).join(" ")}</p>
            <div className="mt-1.5 flex items-center gap-2.5 text-[10px] tabular-nums text-white/80">
              <span className="inline-flex items-center gap-1">
                <Eye className="size-3" />
                {prev.views ? formatCompact(prev.views, locale) : "—"}
              </span>
              <Heart className="size-3 fill-sambal text-sambal" />
            </div>
          </div>
          <span className="absolute left-2.5 top-8 z-10 inline-flex items-center gap-1 rounded-full bg-mint px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-night">
            <Check className="size-2.5" />
            {t("published")}
          </span>
        </Phone>
      </motion.div>

      {/* Front phone: a creator filming at the store */}
      <motion.div
        aria-hidden
        className="absolute right-[10%] top-[12%] z-20 w-[43%]"
        initial={false}
        animate={reduce ? { rotate: 4 } : { rotate: 4, y: [0, -12, 0] }}
        transition={{ y: { duration: 6, repeat: Infinity, ease: "easeInOut", delay: 1.2 } }}
      >
        <Phone>
          <Shot scene={now} reduce={reduce} zoom />
          <Viewfinder beat={beat} reduce={reduce} />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-night/90 via-night/40 to-transparent px-3 pb-3.5 pt-14 text-white">
            <div className="flex items-center gap-2">
              <img src={now.avatar} alt="" className="size-6 shrink-0 rounded-full border border-white/70 object-cover" />
              <p className="truncate text-[12px] font-semibold">{now.name}</p>
            </div>
            <p className="mt-1 flex items-center gap-1 truncate text-[10px] text-white/80">
              <MapPin className="size-3 shrink-0" />
              {t("filmingAt", { place: `${tx(currentStore.name)} · Bangsar` })}
            </p>
          </div>
        </Phone>
      </motion.div>

      {/* Floating: who got matched */}
      <motion.div
        className="absolute bottom-[4%] left-[5%] z-30 flex items-center gap-3 rounded-[14px] border border-line bg-surface/95 px-3.5 py-2.5 shadow-float"
        initial={false}
        animate={reduce ? {} : { y: [0, -6, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
      >
        <div className="flex -space-x-2">
          {faces.map((c) => (
            <img key={c.id} src={c.avatar} alt="" className="size-7 rounded-full border-2 border-surface object-cover" />
          ))}
        </div>
        <p className="text-[12px] font-semibold leading-tight text-ink">{t("matched", { n: 12 })}</p>
      </motion.div>

      {/* Floating: check-in stamp, appears on the filming beat */}
      <AnimatePresence>
        {step >= 1 && (
          <motion.div
            key={`in-${beat}`}
            className="absolute right-[4%] top-[52%] z-30 flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink shadow-float"
            initial={reduce ? false : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            <span className="grid size-4 place-items-center rounded-full bg-mint text-night">
              <Check className="size-3" />
            </span>
            {t("checkedIn")}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Phone({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative aspect-[9/19] rounded-[30px] bg-night p-[5px] shadow-float">
      <div className="relative h-full overflow-hidden rounded-[25px] bg-kopi">
        {children}
        <span className="absolute left-1/2 top-1.5 z-10 h-4 w-[34%] -translate-x-1/2 rounded-full bg-night" />
      </div>
    </div>
  );
}

/** The creator's own photo, cross-fading between beats with a slow push-in. */
function Shot({ scene, reduce, zoom }: { scene: Scene; reduce: boolean; zoom?: boolean }) {
  return (
    <AnimatePresence initial={false}>
      <motion.img
        key={scene.id}
        src={scene.avatar}
        alt=""
        className="absolute inset-0 size-full object-cover"
        initial={reduce ? false : { opacity: 0, scale: zoom ? 1.12 : 1.04 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0 }}
        transition={{ opacity: { duration: 0.6, ease: EASE }, scale: { duration: zoom ? BEAT_MS / 1000 : 0.6, ease: "easeOut" } }}
      />
    </AnimatePresence>
  );
}

/** Camera chrome: REC with a running timer, corner brackets and a focus box. */
function Viewfinder({ beat, reduce }: { beat: number; reduce: boolean }) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    setSec(0);
    if (reduce) return;
    const id = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [beat, reduce]);
  const corner = "absolute size-4 border-white/85";
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <div className="absolute left-3 top-7 flex items-center gap-1.5 rounded-full bg-night/55 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white">
        <motion.span
          className="size-1.5 rounded-full bg-sambal"
          animate={reduce ? {} : { opacity: [1, 0.25, 1] }}
          transition={{ duration: 1.2, repeat: Infinity }}
        />
        REC 00:{String(sec + 8).padStart(2, "0")}
      </div>
      <span className={cn(corner, "left-3 top-14 border-l-2 border-t-2")} />
      <span className={cn(corner, "right-3 top-14 border-r-2 border-t-2")} />
      <span className={cn(corner, "bottom-24 left-3 border-b-2 border-l-2")} />
      <span className={cn(corner, "bottom-24 right-3 border-b-2 border-r-2")} />
      <motion.span
        key={beat}
        className="absolute left-1/2 top-[38%] size-12 -translate-x-1/2 rounded-[6px] border border-mint"
        initial={reduce ? false : { opacity: 0, scale: 1.4 }}
        animate={{ opacity: [0, 1, 1, 0.5], scale: [1.4, 1, 1, 1] }}
        transition={{ duration: 1.4, ease: EASE }}
      />
    </div>
  );
}
