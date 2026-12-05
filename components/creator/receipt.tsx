"use client";

import { motion, useReducedMotion } from "framer-motion";
import { EASE, cn } from "@/lib/utils";

/** 72px round stamp at -10°, the same one the home page slip uses. */
export function Stamp({ top, main, play, delay = 0 }: { top: string; main: string; play?: boolean; delay?: number }) {
  const reduce = useReducedMotion();
  const anim = play && !reduce;
  return (
    <motion.span
      initial={anim ? { opacity: 0, scale: 0.96 } : false}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: anim ? delay : 0, duration: 0.16, ease: EASE }}
      className="grid size-[72px] shrink-0 -rotate-[10deg] place-items-center rounded-full border-2 border-sambal text-center font-sans text-[10px] font-bold uppercase leading-tight text-sambal"
    >
      <span>
        {top}
        <br />
        <span className="font-display text-[15px] normal-case">{main}</span>
      </span>
    </motion.span>
  );
}

export interface ReceiptRow {
  label: string;
  value: React.ReactNode;
}

/**
 * The 合作单: the merchant prints a request, the creator receives a receipt.
 * With `play`, it "slides up" out of the bottom bar (收单), the reverse of the home page's print.
 * Played only after accepting, applying, or sending a draft.
 */
export function Receipt({
  head,
  no,
  sub,
  rows,
  stamp,
  footer,
  play,
  className,
}: {
  head: string;
  no?: string;
  sub?: string;
  rows: ReceiptRow[];
  stamp?: { top: string; main: string };
  footer?: React.ReactNode;
  play?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const anim = play && !reduce;
  const fade = play && reduce;
  const lineDelay = (i: number) => (anim ? 0.42 + i * 0.04 : 0);

  return (
    <motion.section
      initial={anim ? { clipPath: "inset(100% 0 0 0)", y: 12 } : fade ? { opacity: 0 } : false}
      animate={{ clipPath: "inset(0% 0 0 0)", y: 0, opacity: 1 }}
      transition={{ duration: anim ? 0.42 : 0.2, ease: EASE }}
      className={cn("receipt-shadow", className)}
    >
      <div className="receipt-paper px-5 text-[13px]">
        <div className="flex items-baseline justify-between gap-3 text-[11px] uppercase tracking-[0.16em] text-ink-faint">
          <span>{head}</span>
          {no && <span className="tabular-nums">No. {no}</span>}
        </div>
        {sub && <p className="mt-2 text-sm font-semibold text-ink">{sub}</p>}
        <div className="rule-dashed my-3" />
        <dl>
          {rows.map((r, i) => (
            <motion.div
              key={r.label}
              initial={anim ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              transition={{ delay: lineDelay(i), duration: 0.16 }}
              className="flex items-end gap-2 py-1"
            >
              <dt className="shrink-0 text-ink-muted">{r.label}</dt>
              <span className="leader" aria-hidden />
              <dd className="max-w-[62%] text-right tabular-nums text-ink">{r.value}</dd>
            </motion.div>
          ))}
        </dl>
        {(stamp || footer) && (
          <>
            <div className="rule-dashed my-3" />
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 text-xs text-ink-muted">{footer}</div>
              {stamp && <Stamp {...stamp} play={play} delay={lineDelay(rows.length) + 0.08} />}
            </div>
          </>
        )}
      </div>
    </motion.section>
  );
}
