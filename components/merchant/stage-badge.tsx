"use client";

import { useTranslations } from "next-intl";
import type { CollabStage } from "@/types";
import { cn } from "@/lib/utils";

// Merchant-owned stages use sambal; waiting on the creator stays neutral; ends are green or muted.
const TONE: Record<CollabStage, string> = {
  awaiting_reply: "bg-surface-2 text-ink-muted",
  quoted: "bg-sambal-soft text-sambal-hover",
  negotiating: "bg-warning/15 text-warning-text",
  awaiting_visit: "bg-surface-2 text-ink",
  awaiting_draft: "bg-surface-2 text-ink",
  in_review: "bg-sambal-soft text-sambal-hover",
  revising: "bg-warning/15 text-warning-text",
  awaiting_publish: "bg-surface-2 text-ink",
  awaiting_check: "bg-sambal-soft text-sambal-hover",
  done: "bg-success-soft text-success",
  declined: "bg-surface-2 text-ink-faint",
  cancelled: "bg-surface-2 text-ink-faint",
};

export function StageBadge({ stage, className }: { stage: CollabStage; className?: string }) {
  const t = useTranslations("stage");
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", TONE[stage], className)}>
      <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden />
      {t(stage)}
    </span>
  );
}
