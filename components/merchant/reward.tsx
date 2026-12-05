"use client";

import { useTranslations } from "next-intl";
import { useText } from "@/lib/demo/text";
import { formatRM } from "@/lib/utils";
import type { Reward } from "@/types";

/**
 * One label for a reward, used in lists, the order table and previews (layout draft §2):
 * 无报酬 / 体验置换 · 双人套餐 / 固定现金 · RM 150／位 / 达人报价.
 */
export function useRewardLabel() {
  const t = useTranslations("reward");
  const tx = useText();
  return (r: Reward, opts: { long?: boolean } = {}) => {
    switch (r.type) {
      case "fixed":
        return t("fixed", { amount: formatRM(r.amount ?? 0) });
      case "experience": {
        const base = r.item ? t("experience", { item: tx(r.item) }) : t("experienceBare");
        return opts.long && r.detail ? `${base} ${tx(r.detail)}` : base;
      }
      case "creator_quote":
        // 优化3: a cash range; the creator quotes once inside it.
        if (r.amount && r.min != null) return t("range", { min: formatRM(r.min), max: formatRM(r.amount) });
        return r.amount ? t("quoteUpTo", { amount: formatRM(r.amount) }) : t("quote");
      default:
        return t("none");
    }
  };
}
