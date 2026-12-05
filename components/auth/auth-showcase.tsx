"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import { Check, Eye } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { creators } from "@/lib/mock/creators";
import { CAFE_PHOTOS, FOOD_PHOTOS, getProfile, unsplash } from "@/lib/mock/merchant";
import { VOCAB, scoreProfile } from "@/lib/domain/keywords";
import { useText } from "@/lib/demo/text";
import { PlatformIcon } from "@/components/ai/platform-icon";
import { cn, EASE, formatCompact } from "@/lib/utils";

// The auth pages' right panel (优化3, after sojet.com.au's hero): a light stage with a fine grid and
// three tilted phones that drift and cycle through short food posts from real library creators. The
// names, avatars, keywords and view counts are the library's own; the food photos are stock stand-ins
// (the library has no work images). Reduced motion keeps the phones still on their first post.

const BRIEF_WORDS = ["咖啡", "咖啡烘焙店", "甜品冰品"];
const STAGES = ["matched", "visited", "published"] as const;
const SLIDE_MS = 3600;
const PHOTOS = [...CAFE_PHOTOS.slice(0, 8), ...FOOD_PHOTOS.slice(0, 8)];

/** Phone placement on the stage: left, front, right. Tilt, depth and drift phase differ per phone. */
const PHONES = [
  { x: "-62%", y: 34, rotate: -9, scale: 0.84, z: 10, drift: 0 },
  { x: "-50%", y: 0, rotate: 3, scale: 1, z: 30, drift: 1.4 },
  { x: "-36%", y: 46, rotate: 12, scale: 0.8, z: 20, drift: 2.6 },
] as const;
const PHONE_LEFT = ["30%", "50%", "72%"];

function useCountUp(to: number, run: boolean, duration = 1.4) {
  const [n, setN] = useState(run ? 0 : to);
  useEffect(() => {
    if (!run) return setN(to);
    const c = animate(0, to, { duration, ease: [0.23, 1, 0.32, 1], onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [to, run, duration]);
  return n;
}

type Post = { id: string; name: string; avatar: string; platform: string; words: string[]; views?: number; photo: string };

export function AuthShowcase() {
  const t = useTranslations("auth.showcase");
  const reduce = !!useReducedMotion();

  const library = useMemo(() => creators.filter((c) => c.id !== "mia"), []);
  const regions = useMemo(() => new Set(library.flatMap((c) => getProfile(c.id).regions)).size, [library]);

  // The best café matches in Kuala Lumpur, ranked by the same keyword scoring the app uses.
  const posts = useMemo<Post[]>(
    () =>
      library
        .map((c) => ({ c, p: getProfile(c.id), s: scoreProfile(getProfile(c.id), BRIEF_WORDS) }))
        .filter((x) => x.s.hits.length && x.c.avatar && !x.c.avatar.startsWith("data:") && x.p.avgPlays)
        .sort((a, b) => b.s.score - a.s.score)
        .slice(0, 9)
        .map(({ c, p, s }, i) => ({
          id: c.id,
          name: c.name,
          avatar: c.avatar,
          platform: c.platforms[0],
          words: s.hits.slice(0, 2).map((h) => h.keyword),
          views: p.avgPlays,
          photo: unsplash(PHOTOS[(i * 5) % PHOTOS.length]),
        })),
    [library],
  );
  const strip = useMemo(() => library.filter((c) => c.avatar && !c.avatar.startsWith("data:")).slice(0, 24), [library]);

  // One clock drives all three phones; each phone shows every third post, a beat apart.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setTick((n) => n + 1), SLIDE_MS);
    return () => clearInterval(id);
  }, [reduce]);

  const statCreators = useCountUp(library.length, !reduce);
  const statWords = useCountUp(VOCAB.length, !reduce);
  const statRegions = useCountUp(regions, !reduce);

  return (
    <div className="relative flex h-full flex-col overflow-hidden border-l border-line bg-surface-2">
      {/* Fine grid, faded out toward the edges */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70 [background-image:linear-gradient(oklch(var(--fg)/0.06)_1px,transparent_1px),linear-gradient(90deg,oklch(var(--fg)/0.06)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_55%,black,transparent)]"
      />

      <div className="relative px-10 pt-12 xl:px-14 xl:pt-14">
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-sambal">{t("eyebrow")}</p>
        <h2 className="mt-3 max-w-[22ch] text-balance font-display text-[32px] font-semibold leading-[1.1] tracking-[-0.02em] text-ink xl:text-[38px]">{t("title")}</h2>
      </div>

      {/* The phones */}
      <div className="relative min-h-[420px] flex-1" aria-hidden>
        {PHONES.map((ph, i) => {
          const post = posts.length ? posts[(tick + i * 3) % posts.length] : null;
          return (
            <motion.div
              key={i}
              className="absolute top-[8%] w-[38%] max-w-[230px]"
              style={{ left: PHONE_LEFT[i], zIndex: ph.z, x: ph.x }}
              initial={reduce ? false : { opacity: 0, y: ph.y + 40, rotate: ph.rotate, scale: ph.scale }}
              animate={
                reduce
                  ? { opacity: 1, y: ph.y, rotate: ph.rotate, scale: ph.scale }
                  : { opacity: 1, y: [ph.y, ph.y - 12, ph.y], rotate: ph.rotate, scale: ph.scale }
              }
              transition={
                reduce
                  ? { duration: 0 }
                  : {
                      opacity: { duration: 0.6, delay: 0.15 * i, ease: EASE },
                      y: { duration: 7, repeat: Infinity, ease: "easeInOut", delay: ph.drift },
                    }
              }
            >
              <Phone post={post} stage={STAGES[(tick + i) % STAGES.length]} front={i === 1} reduce={reduce} />
            </motion.div>
          );
        })}
      </div>

      {/* Library strip + numbers */}
      <div className="relative border-t border-line bg-surface-2/80 px-10 pb-8 pt-5 xl:px-14">
        <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]" aria-hidden>
          <div className="flex w-max animate-marquee gap-2">
            {[...strip, ...strip].map((c, i) => (
              <SafeImg key={`${c.id}-${i}`} src={c.avatar} className="size-9 shrink-0 rounded-full border-2 border-surface bg-line object-cover" />
            ))}
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-6">
          {(
            [
              [statCreators, t("statCreators")],
              [statWords, t("statKeywords")],
              [statRegions, t("statRegions")],
            ] as const
          ).map(([n, label]) => (
            <div key={label}>
              <dt className="sr-only">{label}</dt>
              <dd className="font-display text-[28px] font-semibold leading-none tabular-nums text-ink">{n}</dd>
              <p className="mt-1.5 text-xs text-ink-muted">{label}</p>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

function Phone({ post, stage, front, reduce }: { post: Post | null; stage: (typeof STAGES)[number]; front: boolean; reduce: boolean }) {
  const t = useTranslations("auth.showcase");
  const tx = useText();
  const locale = useLocale();
  return (
    <div className="relative aspect-[9/19] rounded-[34px] bg-night p-[6px] shadow-float">
      <div className="relative h-full overflow-hidden rounded-[28px] bg-kopi">
        <AnimatePresence initial={false}>
          {post && (
            <motion.div
              key={post.id}
              className="absolute inset-0"
              initial={reduce ? false : { opacity: 0, scale: 1.06 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.7, ease: EASE }}
            >
              <SafeImg src={post.photo} className="absolute inset-0 size-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-night/90 via-night/50 to-transparent px-3 pb-4 pt-16 text-white">
                <div className="flex items-center gap-2">
                  <SafeImg src={post.avatar} className="size-7 shrink-0 rounded-full border border-white/70 bg-white/20 object-cover" />
                  <p className="flex min-w-0 items-center gap-1 text-[12px] font-semibold">
                    <span className="truncate">{post.name}</span>
                    <PlatformIcon platform={post.platform as never} className="size-3 shrink-0 text-white/70" />
                  </p>
                </div>
                <p className="mt-1.5 truncate text-[11px] text-white/80">{post.words.map((w) => `#${tx(w)}`).join(" ")}</p>
                {post.views ? (
                  <p className="mt-1 flex items-center gap-1 text-[11px] tabular-nums text-white/70">
                    <Eye className="size-3" />
                    {t("views", { n: formatCompact(post.views, locale) })}
                  </p>
                ) : null}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* Notch */}
        <span className="absolute left-1/2 top-2 z-10 h-[18px] w-[34%] -translate-x-1/2 rounded-full bg-night" />
        {front && (
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={stage}
              initial={reduce ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.2, ease: EASE }}
              className={cn(
                "absolute right-3 top-9 z-10 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em]",
                stage === "published" ? "bg-mint text-night" : "bg-white/90 text-ink",
              )}
            >
              {stage === "published" && <Check className="size-3" />}
              {t(`stage.${stage}`)}
            </motion.span>
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

/** An image that hides itself if it fails to load (offline demo), so no broken-image icon shows. */
function SafeImg({ src, className }: { src: string; className?: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    const el = ref.current;
    // The error can fire before hydration; check the finished state too.
    if (el && el.complete && el.naturalWidth === 0) setBad(true);
  }, [src]);
  return <img ref={ref} src={src} alt="" onError={() => setBad(true)} className={cn(className, bad && "invisible")} />;
}
