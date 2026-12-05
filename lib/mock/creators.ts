// Creators come from the 博主美食关键词库 (lib/data/bloggers.json, built by scripts/import-bloggers.py).
// The library has no follower, price or play numbers, so those stay empty: the UI shows 「暂无数据」.
// Mia (mia.tandian) is the one fictional test creator, kept for the creator-side demo login.

import type { Category, City, Creator, KeywordCategory, Platform } from "@/types";
import library from "@/lib/data/bloggers.json";
import { keywordLabel } from "@/lib/i18n/data";

export const img = (seed: string) => `https://picsum.photos/seed/${seed}/800/1000`;

export interface Blogger {
  no: number;
  id: string;
  platform: Platform;
  name: string;
  handle: string;
  url: string;
  covers: number;
  keywords: Partial<Record<KeywordCategory, string[]>>;
  note: string;
  flags: { noSample: boolean; nonFood: boolean; fewSamples: boolean };
  evidence: [string, string][];
  /** Local copy of the profile photo (public/avatars), from scripts/fetch-avatars.mjs. Absent when it could not be fetched. */
  avatar?: string;
  /** From the creator-search exports (scripts/import-metrics.py). Absent when no row matched. */
  avgViews?: number;
  /** 0–1. */
  avgEngagementRate?: number;
  metricsSource?: string;
}

export interface LibraryKeyword {
  keyword: string;
  category: KeywordCategory;
  count: number;
  rule: string;
}

export const bloggers = library.bloggers as unknown as Blogger[];
export const libraryKeywords = library.keywords as unknown as LibraryKeyword[];

// ───────────── Regions (地区 in the library) ─────────────

export interface Region {
  id: string;
  zh: string;
  name: string;
  city: City;
}

export const regions: Region[] = [
  { id: "kl", zh: "吉隆坡", name: "Kuala Lumpur", city: "kuala-lumpur" },
  { id: "klang-valley", zh: "雪隆巴生谷", name: "Klang Valley", city: "kuala-lumpur" },
  { id: "penang", zh: "槟城", name: "Penang", city: "penang" },
  { id: "johor", zh: "柔佛新山", name: "Johor Bahru", city: "johor-bahru" },
  { id: "melaka", zh: "马六甲", name: "Melaka", city: "other" },
  { id: "north-east", zh: "北马东海岸", name: "North & East Coast", city: "other" },
  { id: "sabah", zh: "沙巴", name: "Sabah", city: "other" },
  { id: "sarawak", zh: "砂拉越", name: "Sarawak", city: "other" },
  { id: "travel", zh: "跨州旅拍", name: "Travels across states", city: "other" },
  { id: "overseas", zh: "海外", name: "Outside Malaysia", city: "other" },
];

const REGION_OF_TAG: Record<string, string> = {
  吉隆坡: "kl",
  雪隆巴生谷: "klang-valley",
  槟城: "penang",
  柔佛新山: "johor",
  马六甲: "melaka",
  北马东海岸: "north-east",
  沙巴: "sabah",
  砂拉越: "sarawak",
  跨州旅拍: "travel",
  跨城旅拍: "travel",
};

/** Region ids for a blogger's 地区 tags. Chinese cities, HK and "新马以外海外" all count as overseas. */
export function regionsOfTags(tags: string[] = []) {
  return Array.from(new Set(tags.map((t) => REGION_OF_TAG[t] ?? "overseas")));
}

// ───────────── Creators ─────────────

const CAFE_WORDS = ["咖啡", "咖啡烘焙店"];
const SWEET_WORDS = ["甜品冰品", "烘焙面包", "传统糕点", "奶茶茶饮"];

function categoriesOf(b: Blogger): Category[] {
  if (b.flags.nonFood) return ["lifestyle"];
  const all = Object.values(b.keywords).flat();
  const out: Category[] = [];
  if (all.some((k) => CAFE_WORDS.includes(k))) out.push("cafe");
  if (all.some((k) => SWEET_WORDS.includes(k))) out.push("dessert");
  const dishes = (b.keywords["菜品与菜系"] ?? []).filter((k) => !CAFE_WORDS.includes(k) && !SWEET_WORDS.includes(k));
  if (dishes.length || !out.length) out.push("restaurant");
  return out;
}

const AVATAR_TINTS = ["#B5523B", "#3F6E5A", "#6B4E9B", "#2F6690", "#A0742A", "#8C3B5E", "#4A5A6A"];

/** Initials on a coloured disc, as a data URI: used when a blogger has no fetched profile photo. */
export function initialsAvatar(name: string, seed: string) {
  const letters = Array.from(name.replace(/[^\p{L}\p{N}]/gu, "")).slice(0, /[一-鿿]/.test(name) ? 1 : 2).join("").toUpperCase() || "?";
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const fill = AVATAR_TINTS[h % AVATAR_TINTS.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${fill}"/><text x="40" y="40" dy=".35em" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${letters.length > 1 ? 30 : 34}" font-weight="600" fill="#fff">${letters.replace(/[<&>]/g, "")}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function bioOf(b: Blogger) {
  const dishes = [...(b.keywords["菜品与菜系"] ?? []), ...(b.keywords["店面类型"] ?? [])].slice(0, 4);
  const zh = b.flags.nonFood ? "内容以非美食为主" : dishes.length ? `常拍：${dishes.join("、")}` : "样本较少，暂无常拍标签";
  const en = b.flags.nonFood ? "Mostly non-food content" : dishes.length ? `Often films: ${dishes.map((k) => keywordLabel(k, "en")).join(", ")}` : "Too few samples to tag yet";
  return { zh, en };
}

const realCreators: Creator[] = bloggers.map((b) => {
  const regionIds = regionsOfTags(b.keywords["地区"]);
  const city = regions.find((r) => r.id === regionIds[0])?.city ?? "other";
  return {
    id: b.id,
    name: b.name,
    handle: b.handle,
    avatar: b.avatar ?? initialsAvatar(b.name, b.id),
    coverImages: [],
    platforms: [b.platform],
    city,
    categories: categoriesOf(b),
    bio: bioOf(b),
    url: b.url,
  };
});

/** The fictional test creator (login mia@creator.pop.my). Her numbers and works are demo data, flagged as a test account. */
export const MIA: Creator = {
  id: "mia",
  name: "Mia Teh",
  handle: "mia.tandian",
  avatar: initialsAvatar("Mia Teh", "mia"),
  coverImages: [],
  platforms: ["tiktok", "xiaohongshu"],
  city: "kuala-lumpur",
  categories: ["cafe", "dessert"],
  followers: 67200,
  engagementRate: 0.083,
  priceRange: { min: 700, max: 1100, currency: "MYR" },
  bio: { en: "Café visits around Bangsar and Mid Valley, every week. (Test account)", zh: "每周探 Bangsar 和 Mid Valley 的咖啡馆。（测试账号）" },
  audience: { gender: "female", ageMin: 20, ageMax: 30 },
  url: "https://www.tiktok.com/@mia.tandian",
  test: true,
};

export const creators: Creator[] = [MIA, ...realCreators];

export function getCreatorById(id: string) {
  return creators.find((c) => c.id === id);
}

/**
 * A creator for any id, so a page never breaks on a row whose creator isn't in the library
 * (e.g. data saved before the library import). Shows as 「未知达人」 with the raw id.
 */
export function creatorOf(id: string): Creator {
  return (
    getCreatorById(id) ?? {
      id,
      name: "Unknown creator",
      handle: id,
      avatar: initialsAvatar("?", id),
      coverImages: [],
      platforms: [],
      city: "other",
      categories: [],
      bio: { zh: "这位达人不在当前的达人库里。", en: "This creator isn't in the current library." },
    }
  );
}
