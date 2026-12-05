"use client";

// The AI match's progress line, at the top of the matched list: a thin bar that fills as the pool is
// scanned, with the running count of matches. After the model pass it folds into one summary line.
// Motion: transform only, 160 ms ease-out; none with reduced motion.

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useReducedMotion } from "framer-motion";
import type { MatchState } from "@/lib/client/ai";
import { cn } from "@/lib/utils";

export function MatchProgress({ m }: { m: MatchState }) {
  const t = useTranslations("wiz.s2.match");
  const reduce = useReducedMotion();
  if (m.phase === "idle") return null;
  const running = m.phase === "scan" || m.phase === "ai";
  const ratio = m.total ? m.scanned / m.total : 0;

  return (
    <div className="border-b border-line px-4 py-2.5" role="status" aria-live="polite">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="flex min-w-0 items-center gap-1.5 text-ink">
          {running && <Loader2 className={cn("size-3.5 shrink-0 text-sambal", !reduce && "animate-spin")} aria-hidden />}
          <span className="truncate font-medium">
            {m.phase === "scan" ? t("scanning") : m.phase === "ai" ? t("reviewing") : m.phase === "error" ? t("error") : m.source === "ai" ? t("doneAi") : t("doneRules")}
          </span>
        </span>
        <span className="shrink-0 font-mono tabular-nums text-ink-muted">
          {/* The count is the point: how many creators have matched so far. */}
          <span className="font-semibold text-ink">{t("matched", { n: m.matched })}</span>
          {running ? ` · ${m.scanned}/${m.total}` : m.ms != null ? ` · ${(m.ms / 1000).toFixed(1)}s` : ""}
        </span>
      </div>
      {running && (
        <div
          className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-label={t("label")}
          aria-valuemin={0}
          aria-valuemax={m.total}
          aria-valuenow={m.scanned}
        >
          <div
            className={cn("h-full origin-left rounded-full bg-sambal", !reduce && "transition-transform duration-fast ease-out")}
            style={{ transform: `scaleX(${m.phase === "ai" ? 1 : ratio})` }}
          />
        </div>
      )}
    </div>
  );
}
