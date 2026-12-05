"use client";

import { useLocale } from "next-intl";
import type { Text } from "@/types";
import { translateData } from "@/lib/i18n/data";

/** Resolve bilingual data, a plain data string (translated if it is library or seed data), or typed text. */
export function textOf(value: Text | undefined, locale: string) {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return translateData(value, locale);
  return locale === "zh" ? value.zh : value.en; // Mock content has no Malay copy yet: ms falls back to English.
}

export function useText() {
  const locale = useLocale();
  return (value: Text | undefined) => textOf(value, locale);
}

export function formatDate(date: string, locale: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) {
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : locale === "ms" ? "ms-MY" : "en-MY", opts).format(new Date(`${date}T00:00:00`));
}
