// Data translation (优化2): the app shows data in English by default, and in Chinese only when the
// language is switched. Two kinds of plain-string data need a lookup:
// - the keyword library (博主美食关键词库) is Chinese at the source: keywords, evidence and notes have
//   English in library-en.json (keywords are also the matching vocabulary, so they stay Chinese inside);
// - the demo seed (orders, briefs, messages) is English at the source, with Chinese in seed-zh.json.
// Text the merchant or creator types is shown as typed.

import libraryEn from "@/lib/data/library-en.json";
import seedZh from "@/lib/data/seed-zh.json";

const EN = libraryEn as Record<string, string>;
const ZH = seedZh as Record<string, string>;

/** A plain data string in the given UI language. Malay uses English (the data has no Malay copy). */
export function translateData(value: string, locale: string): string {
  if (!value) return value;
  if (locale === "zh") return ZH[value] ?? value;
  return EN[value] ?? value;
}

/** A library keyword's label, e.g. 咖啡 → "Coffee" outside Chinese. */
export const keywordLabel = (keyword: string, locale: string) => (locale === "zh" ? keyword : EN[keyword] ?? keyword);
