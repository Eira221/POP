import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Shared easing curve for every animation (SPEC 2.4). */
export const EASE = [0.22, 1, 0.36, 1] as const;

export function formatRM(value: number) {
  return `RM ${Math.round(value).toLocaleString("en-MY")}`;
}

export function formatCompact(value: number, locale: string) {
  return new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatPercent(value: number, locale: string) {
  return new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value);
}
