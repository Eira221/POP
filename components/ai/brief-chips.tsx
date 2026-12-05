"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Flag, MapPin, Sparkles, Users, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import type { BriefField, ParsedBrief } from "@/types";
import { CategoryIcon } from "./category-icon";
import { PlatformIcon } from "./platform-icon";
import { cn, EASE, formatRM } from "@/lib/utils";

interface Chip {
  field: BriefField;
  icon: React.ReactNode;
  value: string;
}

// Where each chip "flies in" from, so the sentence looks like it is coming apart.
const OFFSETS = [
  { x: -60, y: -28, r: -6 },
  { x: 40, y: -36, r: 5 },
  { x: -30, y: 34, r: 4 },
  { x: 70, y: 24, r: -5 },
  { x: -80, y: 10, r: 3 },
  { x: 20, y: 40, r: -4 },
];

export function useBriefChips(brief: ParsedBrief): Chip[] {
  const t = useTranslations();
  const location = brief.area
    ? `${brief.area}, ${t(`taxonomy.cities.${brief.city}`)}`
    : t(`taxonomy.cities.${brief.city}`);
  const audienceBase = t("brief.audienceValue", {
    gender: t(`brief.gender.${brief.audience.gender}`),
    min: brief.audience.ageMin,
    max: brief.audience.ageMax,
  });
  const audience = brief.audience.segment ? `${audienceBase} · ${t(`brief.segment.${brief.audience.segment}`)}` : audienceBase;

  return [
    { field: "location", icon: <MapPin />, value: location },
    { field: "category", icon: <CategoryIcon category={brief.category} />, value: t(`taxonomy.categories.${brief.category}`) },
    {
      field: "platforms",
      icon: <PlatformIcon platform={brief.platforms[0]} />,
      value: brief.platforms.map((p) => t(`taxonomy.platforms.${p}`)).join(" · "),
    },
    { field: "budget", icon: <Wallet />, value: formatRM(brief.budget) },
    { field: "audience", icon: <Users />, value: audience },
    { field: "goal", icon: <Flag />, value: t(`taxonomy.goals.${brief.goal}`) },
  ];
}

/**
 * The structured brief as a row of chips.
 * `animated` plays the fly-in used by the homepage demo.
 * `showSource` marks fields the AI inferred rather than read from the text.
 */
export function BriefChips({
  brief,
  animated = false,
  showSource = false,
  delay = 0,
  className,
}: {
  brief: ParsedBrief;
  animated?: boolean;
  showSource?: boolean;
  delay?: number;
  className?: string;
}) {
  const t = useTranslations("brief");
  const reduce = useReducedMotion();
  const chips = useBriefChips(brief);
  const play = animated && !reduce;

  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {chips.map((chip, i) => {
        const o = OFFSETS[i % OFFSETS.length];
        const inferred = !brief.detected.includes(chip.field);
        return (
          <motion.li
            key={chip.field}
            initial={play ? { opacity: 0, x: o.x, y: o.y, rotate: o.r, scale: 0.9, filter: "blur(6px)" } : false}
            animate={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1, filter: "blur(0px)" }}
            transition={{ duration: 0.5, ease: EASE, delay: delay + i * 0.11 }}
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-2.5 pr-3.5 text-[13px] md:text-sm"
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-surface-2 text-ink [&_svg]:size-3.5">{chip.icon}</span>
            <span className="text-ink-faint">{t(`fields.${chip.field}`)}</span>
            <span className="font-medium text-ink">{chip.value}</span>
            {showSource && (
              <span
                title={inferred ? t("aiSuggested") : t("aiDetected")}
                className={cn("ml-0.5 [&_svg]:size-3", inferred ? "text-ink-faint" : "text-sambal")}
              >
                <Sparkles aria-hidden />
                <span className="sr-only">{inferred ? t("aiSuggested") : t("aiDetected")}</span>
              </span>
            )}
          </motion.li>
        );
      })}
    </ul>
  );
}
