// Mock data for the merchant workbench demo: districts, store-visit profiles for
// every creator, and a seeded set of activities, collaborations and applications.

import type {
  Activity,
  Application,
  Area,
  CampaignBrief,
  CampaignFilters,
  Collaboration,
  Reward,
  ContentFormat,
  ContentGroup,
  Creator,
  CreatorProfile,
  Insight,
  Message,
  Language,
  Persona,
  Platform,
  Store,
  TaskInfo,
  Text,
  TimeSlot,
  Work,
} from "@/types";
import { MIA, bloggers, creators, img, regions, regionsOfTags, type Blogger } from "./creators";
import { STORE_KEYWORDS, keywordsFromText, scoreProfile, sortByWeight, type KeywordHit } from "@/lib/domain/keywords";

export { regions };

/** The demo's "today". Everything is dated relative to it. */
export const TODAY = "2026-12-05";

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysFromToday(date: string) {
  const a = new Date(`${TODAY}T00:00:00`).getTime();
  const b = new Date(`${date}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// ───────────── Districts ─────────────

export const areas: Area[] = [
  { id: "bangsar", zh: "孟沙", name: "Bangsar", city: "kuala-lumpur", nearby: ["mid-valley", "ttdi", "klcc"], region: "kl" },
  { id: "mid-valley", zh: "谷中城", name: "Mid Valley", city: "kuala-lumpur", nearby: ["bangsar", "pj"], region: "kl" },
  { id: "klcc", zh: "双峰塔", name: "KLCC", city: "kuala-lumpur", nearby: ["bukit-bintang", "bangsar"], region: "kl" },
  { id: "bukit-bintang", zh: "武吉免登", name: "Bukit Bintang", city: "kuala-lumpur", nearby: ["klcc", "cheras"], region: "kl" },
  { id: "mont-kiara", zh: "满家乐", name: "Mont Kiara", city: "kuala-lumpur", nearby: ["ttdi", "damansara"], region: "kl" },
  { id: "ttdi", zh: "敦依斯迈花园", name: "TTDI", city: "kuala-lumpur", nearby: ["damansara", "bangsar", "mont-kiara"], region: "kl" },
  { id: "damansara", zh: "白沙罗上城", name: "Damansara Uptown", city: "kuala-lumpur", nearby: ["ttdi", "pj"], region: "klang-valley" },
  { id: "pj", zh: "八打灵再也", name: "Petaling Jaya", city: "kuala-lumpur", nearby: ["damansara", "mid-valley"], region: "klang-valley" },
  { id: "cheras", zh: "蕉赖", name: "Cheras", city: "kuala-lumpur", nearby: ["bukit-bintang"], region: "kl" },
  { id: "george-town", zh: "乔治市", name: "George Town", city: "penang", nearby: ["gurney"], region: "penang" },
  { id: "gurney", zh: "葛尼", name: "Gurney", city: "penang", nearby: ["george-town", "tanjung-bungah"], region: "penang" },
  { id: "tanjung-bungah", zh: "丹绒武雅", name: "Tanjung Bungah", city: "penang", nearby: ["gurney"], region: "penang" },
  { id: "mount-austin", zh: "奥斯汀山", name: "Mount Austin", city: "johor-bahru", nearby: ["danga-bay"], region: "johor" },
  { id: "danga-bay", zh: "丹加湾", name: "Danga Bay", city: "johor-bahru", nearby: ["mount-austin"], region: "johor" },
];

export const areaById = (id: string) => areas.find((a) => a.id === id);
export const regionById = (id: string) => regions.find((r) => r.id === id);
/** Name of a district or of a region (both can appear where an area is expected). */
export const areaName = (id: string, locale?: string) => {
  const a = areaById(id) ?? regionById(id);
  if (!a) return id;
  return locale === "zh" && a.zh ? a.zh : a.name;
};
/** The region a district is in; a region id maps to itself. */
export const regionOf = (id: string) => areaById(id)?.region ?? (regionById(id) ? id : undefined);
/** Whether someone who covers `reach` (districts or regions) can visit `area`. */
export const reaches = (reach: string[], area: string) => {
  const region = regionOf(area);
  return reach.some((r) => r === area || (!!region && (r === region || regionOf(r) === area)));
};

// Home areas are spread so that Cheras is thin (shows the "try nearby" state).
const HOME_AREAS: Record<string, string[]> = {
  "kuala-lumpur": ["bangsar", "mid-valley", "ttdi", "bangsar", "klcc", "mont-kiara", "damansara", "pj", "bukit-bintang", "bangsar"],
  penang: ["george-town", "gurney", "tanjung-bungah"],
  "johor-bahru": ["mount-austin", "danga-bay"],
};

// ───────────── Store ─────────────

export const stores: Store[] = [
  {
    id: "kopi-lane",
    name: { zh: "一角咖啡", en: "Sudut Kopi" },
    city: "kuala-lumpur",
    area: "bangsar",
    address: "12, Jalan Telawi 3, Bangsar Baru, 59100 Kuala Lumpur",
    mapUrl: "https://maps.google.com/?q=Jalan+Telawi+3+Bangsar",
    image: unsplash("1554118811-1e0d58224f24"),
  },
];
export const currentStore = stores[0];

// ───────────── Creator profiles ─────────────

const GROUP_OF: Record<string, ContentGroup> = {
  restaurant: "food",
  cafe: "cafe",
  dessert: "cafe",
  beauty: "beauty",
  nails: "beauty",
  hair: "beauty",
  fashion: "lifestyle",
  retail: "lifestyle",
  fitness: "lifestyle",
  lifestyle: "lifestyle",
};

const CAPTIONS: Record<ContentGroup, { zh: string; en: string }[]> = {
  food: [
    { zh: "{area} 这家午餐，排队值不值？", en: "Is this {area} lunch spot worth the queue?" },
    { zh: "RM 20 以内吃饱的 {area} 小店", en: "Full for under RM 20 in {area}" },
    { zh: "下班后的 {area} 宵夜路线", en: "After-work supper route in {area}" },
  ],
  cafe: [
    { zh: "藏在 {area} 的燕麦拿铁", en: "The oat latte hiding in {area}" },
    { zh: "{area} 午休 30 分钟咖啡馆", en: "A 30-minute lunch-break café in {area}" },
    { zh: "周末在 {area} 慢慢喝一杯", en: "A slow weekend cup in {area}" },
  ],
  beauty: [
    { zh: "{area} 美甲店真实体验", en: "Honest nail studio visit in {area}" },
    { zh: "在 {area} 剪了个新发型", en: "New haircut in {area}" },
  ],
  lifestyle: [
    { zh: "{area} 周末逛什么", en: "What to do in {area} this weekend" },
    { zh: "{area} 一日 vlog", en: "A day in {area}" },
  ],
};

const STORE_HISTORY = ["Kumo Dessert Bar", "Sambal & Co.", "Ombak Coffee", "Tepi Bakehouse", "Hikari Ramen", "Bloom Hair Atelier", "Stride Pilates"];

function postUrl(platform: Platform, handle: string, id: string) {
  if (platform === "tiktok") return `https://www.tiktok.com/@${handle}/video/${id}`;
  if (platform === "xiaohongshu") return `https://www.xiaohongshu.com/explore/${id}`;
  return `https://www.instagram.com/p/${id}`;
}

function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

// Food and café photos (Unsplash), so the demo looks like store visits rather than random scenery.
export function unsplash(id: string) { return `https://images.unsplash.com/photo-${id}?w=640&h=800&fit=crop&q=70`; }
export const FOOD_PHOTOS = [
  "1504674900247-0877df9cc836", "1493770348161-369560ae357d", "1512621776951-a57141f2eefd", "1540189549336-e6e99c3679fe",
  "1565299624946-b28f40a0ae38", "1567620905732-2d1ec7ab7445", "1517248135467-4c7edcad34c4", "1414235077428-338989a2e8c0",
  "1546069901-ba9599a7e63c", "1555396273-367ea4eb4db5", "1559339352-11d035aa65de", "1569718212165-3a8278d5f624",
  "1563245372-f21724e3856d", "1525755662778-989d0524087e", "1482049016688-2d3e1b311543", "1550547660-d9450f859349",
  "1568901346375-23c9450c58cd",
];
export const CAFE_PHOTOS = [
  "1509042239860-f550ce710b93", "1495474472287-4d71bcdd2085", "1551024601-bec78aea704b", "1488477181946-6428a0291777",
  "1501339847302-ac426a4a7cbb", "1445116572660-236099ec97a0", "1511920170033-f8396924c348", "1461023058943-07fcbe16d735",
  "1484723091739-30a097e8f929", "1578985545062-69928b1d9587", "1558961363-fa8fdf82db35", "1497935586351-b67a49e012bf",
  "1442512595331-e89e73853f31", "1521017432531-fbd92d768814",
];
function workImage(group: ContentGroup, handle: string, k: number) {
  const pool = group === "food" ? FOOD_PHOTOS : group === "cafe" ? CAFE_PHOTOS : null;
  if (!pool) return img(`${group}-${handle}-w${k}`);
  let h = 0;
  for (const ch of handle) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return unsplash(pool[(h + k * 5) % pool.length]);
}

/** Mia, the fictional test creator: her works and numbers are demo data, not from the library. */
function buildDemoProfile(c: Creator, index: number): CreatorProfile {
  const rand = seeded(c.id + c.handle);
  const homes = HOME_AREAS[c.city];
  const homeArea = homes[index % homes.length];
  const home = areaById(homeArea)!;
  const reachAreas = [homeArea, ...home.nearby.slice(0, 2 + Math.floor(rand() * 2))];
  const contentGroups = Array.from(new Set(c.categories.map((k) => GROUP_OF[k])));
  const mainPlatform: Platform = c.platforms.includes("tiktok") ? "tiktok" : c.platforms[0];
  const formats: ContentFormat[] = [];
  if (c.platforms.includes("tiktok") || c.platforms.includes("instagram")) formats.push("short_video");
  if (c.platforms.includes("xiaohongshu") || c.platforms.includes("instagram")) formats.push("photo_post");

  const langSets: Language[][] = [["zh", "en"], ["en", "ms"], ["zh", "en", "ms"], ["en"]];
  const languages = langSets[Math.floor(rand() * langSets.length)];
  const allSlots: TimeSlot[] = ["weekday_lunch", "weekday_evening", "weekend"];
  const slots = allSlots.filter((_, i) => i === 2 || rand() > 0.2);

  const group = contentGroups[0];
  const followers = c.followers ?? 0;
  const recentWorks: Work[] = Array.from({ length: 10 }, (_, k) => {
    const plays = Math.round(followers * (0.25 + rand() * 1.1));
    const cap = CAPTIONS[group][k % CAPTIONS[group].length];
    const area = areaName(reachAreas[k % reachAreas.length]);
    const id = `${c.id}w${k}`;
    return {
      id,
      date: addDays(TODAY, -(2 + k * 3 + Math.floor(rand() * 2))),
      plays,
      likes: Math.round(plays * (0.04 + rand() * 0.05)),
      image: workImage(group, c.handle, k),
      url: postUrl(mainPlatform, c.handle, `7${String(Math.floor(rand() * 1e9)).padStart(9, "0")}`),
      caption: { zh: cap.zh.replace("{area}", area), en: cap.en.replace("{area}", area) },
      platform: mainPlatform,
    };
  });
  const plays = recentWorks.map((w) => w.plays);

  const hasRecord = rand() > 0.3;
  const due = 4 + Math.floor(rand() * 18);
  const fulfilment = hasRecord ? { done: Math.max(1, due - Math.floor(rand() * 3.2)), due } : undefined;

  const historyCount = hasRecord ? 1 + Math.floor(rand() * 3) : 0;
  const history = Array.from({ length: historyCount }, (_, k) => ({
    store: STORE_HISTORY[(index + k * 3) % STORE_HISTORY.length],
    date: addDays(TODAY, -(30 + k * 41 + Math.floor(rand() * 20))),
    result: k % 2
      ? { zh: "按期发布，商家已验收", en: "Published on time, accepted by the store" }
      : { zh: "1 条短视频，修改 1 次后发布", en: "1 short video, published after one revision" },
  }));

  return {
    creatorId: c.id,
    homeArea,
    reachAreas,
    contentGroups,
    formats,
    languages,
    slots,
    recentWorks,
    avgPlays: Math.round(plays.reduce((a, b) => a + b, 0) / plays.length),
    medianPlays: median(plays),
    engagement: Math.round(((c.engagementRate ?? 0) + (rand() - 0.5) * 0.01) * 1000) / 1000,
    metricsUpdatedAt: addDays(TODAY, -1),
    fulfilment,
    visitsInArea: hasRecord ? Math.floor(rand() * 5) : 0,
    trackedVisits: hasRecord && rand() > 0.5 ? 20 + Math.floor(rand() * 140) : undefined,
    quote: c.priceRange && { min: c.priceRange.min, max: c.priceRange.max },
    history,
    social: c.platforms.map((p) => ({ platform: p, url: postUrl(p, c.handle, "").replace(/\/(video|explore|p)\/$/, "") })),
    regions: ["kl"],
    keywords: { 菜品与菜系: ["咖啡", "甜品冰品"], 店面类型: ["咖啡烘焙店"], 店的气质: ["文青文艺"], 地区: ["吉隆坡"] },
    evidence: [
      ["咖啡", "Test account: visits cafés in Bangsar and Mid Valley every week"],
      ["甜品冰品", "Test account: often films cakes and desserts"],
      ["咖啡烘焙店", "Test account: mostly filmed in cafés"],
      ["文青文艺", "Test account: calm, artsy visuals"],
    ],
    flags: { test: true },
    note: "Test account: works and numbers are demo data, not from the library",
  };
}

/**
 * Demo quote for a library blogger (Eira, 2026-12-05: 报价随机生成). Random but fixed per blogger
 * (seeded by id) so it doesn't change between reloads: from RM 200–1,450, range width RM 100–400.
 */
function demoQuote(id: string) {
  const rand = seeded(`quote-${id}`);
  const min = 200 + Math.floor(rand() * 26) * 50;
  return { min, max: min + (2 + Math.floor(rand() * 7)) * 50 };
}

const HISTORY_RESULTS = [
  { zh: "按期发布，商家已验收", en: "Published on time, accepted by the store" },
  { zh: "1 条短视频，修改 1 次后发布", en: "1 short video, published after one revision" },
  { zh: "到店拍摄，3 天内交稿", en: "Visited and filmed, draft in 3 days" },
  { zh: "图文 + 短视频各 1 条，按期发布", en: "1 photo post + 1 short video, on time" },
  { zh: "延期 2 天发布，商家已验收", en: "Published 2 days late, accepted by the store" },
];

/**
 * Demo fulfilment and foot-traffic record (优化2): random but seeded by id, so every library
 * blogger shows the same numbers on every reload. Marked as demo data in DESIGN-BACKEND §6.2a.
 */
function demoTrack(id: string) {
  const rand = seeded(`track-${id}`);
  const due = 2 + Math.floor(rand() * 16);
  const done = Math.max(1, due - Math.floor(rand() * 3));
  const historyCount = 1 + Math.floor(rand() * 3);
  const start = Math.floor(rand() * STORE_HISTORY.length);
  const history = Array.from({ length: historyCount }, (_, k) => ({
    store: STORE_HISTORY[(start + k * 2) % STORE_HISTORY.length],
    date: addDays(TODAY, -(12 + k * 37 + Math.floor(rand() * 20))),
    result: HISTORY_RESULTS[Math.floor(rand() * HISTORY_RESULTS.length)],
  }));
  return {
    fulfilment: { done, due },
    visitsInArea: 1 + Math.floor(rand() * 9),
    trackedVisits: 15 + Math.floor(rand() * 180),
    history,
  };
}

/**
 * A real blogger from the keyword library: platform, homepage, regions, keywords and evidence, plus
 * Average Views and Average Engagement Rate where the creator-search exports had a row for them.
 * The quote and the fulfilment / foot-traffic record are random demo values. No works.
 */
function libraryProfile(b: Blogger): CreatorProfile {
  const regionIds = regionsOfTags(b.keywords["地区"]);
  const c = creators.find((x) => x.id === b.id)!;
  const groups = Array.from(new Set(c.categories.map((k) => GROUP_OF[k])));
  const formats: ContentFormat[] =
    b.platform === "xiaohongshu" ? ["photo_post"] : b.platform === "instagram" ? ["short_video", "photo_post"] : ["short_video"];
  return {
    creatorId: b.id,
    homeArea: regionIds[0] ?? "",
    reachAreas: regionIds,
    contentGroups: groups,
    formats,
    languages: [],
    slots: [],
    recentWorks: [],
    avgPlays: b.avgViews,
    engagement: b.avgEngagementRate,
    quote: demoQuote(b.id),
    ...demoTrack(b.id),
    social: [{ platform: b.platform, url: b.url }],
    regions: regionIds,
    keywords: b.keywords,
    evidence: b.evidence,
    flags: { noSample: b.flags.noSample || undefined, nonFood: b.flags.nonFood || undefined, fewSamples: b.flags.fewSamples || undefined },
    note: b.note || undefined,
    covers: b.covers,
  };
}

export const profiles: CreatorProfile[] = [buildDemoProfile(MIA, 0), ...bloggers.map(libraryProfile)];
const profileMap = new Map(profiles.map((p) => [p.creatorId, p]));
/** An empty profile for an id that isn't in the library, so pages degrade to 「暂无数据」 instead of crashing. */
const emptyProfile = (creatorId: string): CreatorProfile => ({
  creatorId,
  homeArea: "",
  reachAreas: [],
  contentGroups: [],
  formats: [],
  languages: [],
  slots: [],
  recentWorks: [],
  visitsInArea: 0,
  history: [],
  social: [],
  regions: [],
  keywords: {},
  evidence: [],
  flags: {},
});
export const getProfile = (creatorId: string) => profileMap.get(creatorId) ?? emptyProfile(creatorId);

export function fulfilmentRate(p: CreatorProfile) {
  return p.fulfilment ? p.fulfilment.done / p.fulfilment.due : undefined;
}

// ───────────── Matching (keyword library, §6.2) ─────────────

export type CreatorSort = "recommended" | "recent_plays" | "fulfilment";

export interface RankedCreator {
  creator: Creator;
  profile: CreatorProfile;
  score: number;
  /** A checkable fact explaining the ranking. */
  reason: { key: "keywords" | "visits" | "fulfilment" | "median" | "nearby"; params: Record<string, string | number> };
  /** Library keywords this creator shares with the campaign, with the evidence text. */
  hits: KeywordHit[];
}

/** Library keywords the campaign is about: the merchant's own pick, else the store's words plus words found in the brief. */
export function campaignKeywords(f: Pick<CampaignFilters, "keywords">, texts: string[] = [], storeId = currentStore.id): string[] {
  if (f.keywords?.length) return sortByWeight(f.keywords);
  return sortByWeight([...(STORE_KEYWORDS[storeId] ?? []), ...keywordsFromText(texts.join("\n"))]);
}

function rank(creator: Creator, profile: CreatorProfile, wanted: string[], primaryRegion?: string): RankedCreator | null {
  const { score: kw, hits } = scoreProfile(profile, wanted);
  if (!hits.length) return null;
  let score = kw;
  // Region unknown in the library: still listed, but below those known to film here.
  if (!profile.regions.length) score *= 0.85;
  else if (primaryRegion && profile.regions[0] === primaryRegion) score += 5;
  return {
    creator,
    profile,
    score: Math.min(100, Math.round(score * 10) / 10),
    reason: { key: "keywords", params: { words: hits.map((h) => h.keyword).join("、"), n: hits.length } },
    hits,
  };
}

/** Workbench list: creators who cover `area` (a district or a region), ranked on the store's keywords. */
export function rankCreators(area: string, group: ContentGroup | "all", sort: CreatorSort): RankedCreator[] {
  const wanted = campaignKeywords({});
  const ranked = creators
    .map((creator) => ({ creator, profile: getProfile(creator.id) }))
    .filter(({ profile }) => !profile.flags.noSample && !profile.flags.nonFood)
    .filter(({ profile }) => reaches(profile.reachAreas, area))
    .filter(({ profile }) => group === "all" || profile.contentGroups.includes(group))
    .map(({ creator, profile }) => rank(creator, profile, wanted, regionOf(area)))
    .filter((r): r is RankedCreator => !!r);

  if (sort === "recent_plays") return ranked.sort((a, b) => (b.profile.medianPlays ?? -1) - (a.profile.medianPlays ?? -1) || b.score - a.score);
  if (sort === "fulfilment")
    // Only creators with comparable records are ranked; the rest follow.
    return ranked.sort((a, b) => (fulfilmentRate(b.profile) ?? -1) - (fulfilmentRate(a.profile) ?? -1) || b.score - a.score);
  return ranked.sort((a, b) => b.score - a.score);
}

// ───────────── Campaign wizard helpers ─────────────

export const DEFAULT_FILTERS: CampaignFilters = {
  areas: ["kl", "klang-valley"],
  platforms: [],
  formats: [],
  languages: [],
  slots: [],
};

/**
 * Hard filters drop a creator only when the library knows the fact; unknown facts never exclude.
 * Then everyone left needs at least one shared keyword (regions don't count).
 */
export function matchForCampaign(f: CampaignFilters, texts: string[] = []): RankedCreator[] {
  const wanted = campaignKeywords(f, texts);
  const primary = f.areas[0] ? regionOf(f.areas[0]) : undefined;
  return creators
    .map((creator) => ({ creator, profile: getProfile(creator.id) }))
    .filter(({ profile, creator }) => {
      if (profile.flags.noSample || profile.flags.nonFood) return false;
      if (f.areas.length && profile.reachAreas.length && !f.areas.some((a) => reaches(profile.reachAreas, a))) return false;
      if (f.platforms.length && !f.platforms.some((p) => creator.platforms.includes(p))) return false;
      if (f.formats.length && !f.formats.some((x) => profile.formats.includes(x))) return false;
      if (f.languages.length && profile.languages.length && !f.languages.some((l) => profile.languages.includes(l))) return false;
      if (f.slots.length && profile.slots.length && !f.slots.some((s) => profile.slots.includes(s))) return false;
      if (f.budgetMax && profile.quote && profile.quote.min > f.budgetMax) return false;
      if (f.medianMin && profile.medianPlays != null && profile.medianPlays < f.medianMin) return false;
      if (f.fulfilmentMin && profile.fulfilment && (fulfilmentRate(profile) ?? 0) * 100 < f.fulfilmentMin) return false;
      return true;
    })
    .map(({ creator, profile }) => rank(creator, profile, wanted, primary))
    .filter((r): r is RankedCreator => !!r)
    .sort((a, b) => b.score - a.score);
}

/** What the "AI" pulls out of the coffee-shop sample material. Feeds the brief later. */
export function generateInsights(hasMaterial: boolean): Insight[] {
  const base: Insight[] = [
    { id: "i1", group: "selling_point", text: { zh: "招牌燕麦拿铁，新品上市", en: "Signature oat latte, newly launched" }, source: { zh: "产品图 oat-latte.jpg", en: "Product photo oat-latte.jpg" } },
    { id: "i2", group: "selling_point", text: { zh: "新品首周优惠价", en: "Launch-week price" }, unconfirmed: true },
    { id: "i3", group: "scene", text: { zh: "午间不排队，靠窗位适合拍摄", en: "No lunch queue, window seats good for filming" }, source: { zh: "门店图 storefront.jpg", en: "Store photo storefront.jpg" } },
    { id: "i4", group: "scene", text: { zh: "营业时间 8:00–18:00", en: "Open 8 AM – 6 PM" }, unconfirmed: true },
    { id: "i5", group: "audience", text: { zh: "孟沙商圈上班族", en: "Office workers around Bangsar" }, source: { zh: "你的需求描述", en: "Your description" } },
    { id: "i6", group: "audience", text: { zh: "周末来逛的年轻情侣", en: "Young couples visiting on weekends" } },
    { id: "i7", group: "angle", text: { zh: "午休 30 分钟探店", en: "A 30-minute lunch-break visit" } },
    { id: "i8", group: "angle", text: { zh: "燕麦拿铁 vs 普通拿铁盲测", en: "Blind test: oat latte vs regular latte" } },
  ];
  return hasMaterial ? base : base.filter((i) => i.group !== "scene");
}

/** Strategy keywords shown in "AI 优化达人策略". */
export function generateKeywords(hasMaterial: boolean): Text[] {
  const k: Text[] = [
    { zh: "孟沙", en: "Bangsar" },
    { zh: "燕麦拿铁", en: "Oat latte" },
    { zh: "新品推广", en: "New product" },
    { zh: "上班族午休", en: "Office lunch break" },
    { zh: "工作日 11:30–14:00", en: "Weekdays 11:30–14:00" },
    { zh: "TikTok 短视频", en: "TikTok video" },
  ];
  return hasMaterial ? [...k, { zh: "靠窗座位", en: "Window seats" }, { zh: "拉花特写", en: "Latte-art close-up" }] : k;
}

export const DEFAULT_PERSONAS: Persona[] = [
  {
    id: "p1",
    title: { zh: "上班族午餐探店", en: "Office lunch explorer" },
    description: {
      zh: "周更本地餐饮短视频，常探访写字楼商圈，能在工作日午间到店",
      en: "Weekly local food videos, often around office districts, can visit on weekday lunchtimes",
    },
    keywords: [{ zh: "工作日午间", en: "Weekday lunch" }, { zh: "孟沙 · 谷中城", en: "Bangsar · Mid Valley" }],
  },
  {
    id: "p2",
    title: { zh: "咖啡与周末生活", en: "Coffee & weekend life" },
    description: {
      zh: "拍咖啡馆和周末慢生活，画面干净，粉丝以 20–30 岁女性为主",
      en: "Films cafés and slow weekends with clean visuals, mostly women 20–30",
    },
    keywords: [{ zh: "咖啡甜品", en: "Café & dessert" }, { zh: "周末", en: "Weekends" }],
  },
];

export function emptyBrief(): CampaignBrief {
  return {
    storeName: "Sudut Kopi",
    area: "bangsar",
    address: currentStore.address,
    experience: "",
    reward: { type: "creator_quote", min: 400, amount: 600 },
    deliverable: { platform: "tiktok", format: "short_video", count: 1 },
    visitFrom: addDays(TODAY, 3),
    visitTo: addDays(TODAY, 14),
    visitSlots: "",
    keyMessage: "",
    mustShoot: "",
    avoid: "",
    references: "",
    freedom: "",
    contact: "",
    privateFiles: "",
    draftDue: addDays(TODAY, 17),
    publishDue: addDays(TODAY, 21),
    publishWindow: "",
    usage: "",
  };
}

const sampleBrief: CampaignBrief = {
  ...emptyBrief(),
  experience: "Signature oat latte + one croissant, for two",
  reward: { type: "creator_quote", min: 500, amount: 800 },
  visitSlots: "Weekdays 11:30–14:00",
  keyMessage: "The oat latte is new: smooth, never too heavy",
  mustShoot: "Oat latte in the first 3 seconds; latte-art close-up, window seats, the shop sign",
  avoid: "Don't call it \"the cheapest\"; no comparisons with other brands",
  references: "https://www.tiktok.com/@mia.tandian",
  freedom: "Camera angles and music are up to you",
  contact: "Amy, store manager · 012-345 6789",
  privateFiles: "New menu (PDF)",
  publishWindow: "Tue–Thu 19:00–21:00",
};

/** A pasted brief for the "已有 Brief" path in step 3. All seven required items are present. */
export const SAMPLE_BRIEF_TEXT = `【一角咖啡 · 燕麦拿铁新品探店】
体验内容：招牌燕麦拿铁 + 一份可颂，两人份
必拍画面：开头 3 秒出现燕麦拿铁；拉花特写、靠窗座位、店门口招牌
交付件：TikTok 短视频 1 条，30–60 秒，标注合作关系
到店地址：12, Jalan Telawi 3, Bangsar Baru, 59100 Kuala Lumpur
到店时段：工作日 11:30–14:00
出稿截止：2026-12-22
发布截止：2026-12-26
禁用表达：不要提“最便宜”，不要和其他品牌比较`;

/** Same brief without the publish deadline, to show the "missing items" state. */
export const SAMPLE_BRIEF_MISSING = SAMPLE_BRIEF_TEXT.split("\n").filter((l) => !l.startsWith("发布截止")).join("\n");

// ───────────── Seed activities & orders ─────────────

function c(id: string) {
  return creators.find((x) => x.id === id)!;
}
const byHandle = (h: string) => creators.find((x) => x.handle === h)!.id;

const tastingTask: TaskInfo = {
  area: "bangsar",
  publicAddress: "Jalan Telawi 3, Bangsar Baru",
  experience: "Brunch set for two + two signature drinks",
  reward: { type: "experience", item: "Set for two", detail: "(1 set, weekends only, for two)" },
  slots: 3,
  visitTimes: "Weekends 11:00–16:00",
  usageLimit: "Saturday and Sunday only; book a day ahead",
  platform: "tiktok",
  format: "short_video",
  count: 1,
  mustInclude: "The interior, a close-up of the brunch plating, and the two drinks being made",
  creatorConditions: "Often films food in or around Bangsar",
  applyDeadline: addDays(TODAY, 3),
  draftDue: addDays(TODAY, 10),
  publishDue: addDays(TODAY, 13),
  recruiting: true,
  version: 1,
};

export function seedActivities(): Activity[] {
  return [
    {
      id: "act-oat",
      kind: "campaign",
      title: { zh: "燕麦拿铁新品推广", en: "Oat latte launch" },
      storeId: "kopi-lane",
      status: "active",
      objective: "new_product",
      startDate: addDays(TODAY, -12),
      endDate: addDays(TODAY, 16),
      createdAt: addDays(TODAY, -14),
      coverImage: unsplash("1461023058943-07fcbe16d735"),
      brief: sampleBrief,
      insights: generateInsights(true),
      keywords: generateKeywords(true),
      personas: DEFAULT_PERSONAS,
      filters: DEFAULT_FILTERS,
      candidates: [byHandle("mia.tandian"), byHandle("nrasyknzk"), byHandle("adamhazly"), byHandle("qtqie._"), byHandle("rajafijajuga"), byHandle("irfan.azlan"), byHandle("syafiqahrkayy"), byHandle("sarahjuliafoodie")],
      targetCount: 50,
    },
    {
      id: "act-tasting",
      kind: "task",
      title: { zh: "周末双人试吃", en: "Weekend tasting for two" },
      storeId: "kopi-lane",
      status: "active",
      startDate: addDays(TODAY, -4),
      endDate: addDays(TODAY, 13),
      createdAt: addDays(TODAY, -4),
      coverImage: unsplash("1484723091739-30a097e8f929"),
      task: tastingTask,
    },
    {
      id: "act-brunch",
      kind: "campaign",
      title: { zh: "周末早午餐新菜单", en: "New weekend brunch menu" },
      storeId: "kopi-lane",
      status: "active",
      objective: "new_product",
      startDate: addDays(TODAY, -2),
      endDate: addDays(TODAY, 20),
      createdAt: addDays(TODAY, -3),
      coverImage: unsplash("1567620905732-2d1ec7ab7445"),
      brief: {
        ...sampleBrief,
        experience: "Any two dishes from the new weekend brunch menu + two drinks",
        reward: { type: "creator_quote", min: 700, amount: 1100 },
        visitSlots: "Sat & Sun 10:00–14:00",
        mustShoot: "Pandan pancakes from the new menu in the first 3 seconds; natural window light; two people sharing",
        draftDue: addDays(TODAY, 9),
        publishDue: addDays(TODAY, 12),
      },
      insights: generateInsights(true),
      keywords: generateKeywords(true),
      personas: DEFAULT_PERSONAS,
      filters: DEFAULT_FILTERS,
      candidates: [byHandle("mia.tandian"), byHandle("rajafijajuga"), byHandle("jazlynleong")],
      targetCount: 10,
    },
    {
      id: "act-xmas",
      kind: "campaign",
      title: { zh: "圣诞限定甜点", en: "Christmas dessert special" },
      storeId: "kopi-lane",
      status: "draft",
      objective: "new_product",
      startDate: addDays(TODAY, 8),
      endDate: addDays(TODAY, 28),
      createdAt: addDays(TODAY, -1),
      coverImage: unsplash("1578985545062-69928b1d9587"),
      brief: { ...emptyBrief(), experience: "Christmas yule log cake (limited)" },
      insights: [],
      keywords: [],
      personas: DEFAULT_PERSONAS,
      filters: DEFAULT_FILTERS,
      candidates: [],
      targetCount: 50,
      draftStep: 2,
    },
    {
      id: "act-latteart",
      kind: "task",
      title: { zh: "拉花课体验", en: "Latte-art class" },
      storeId: "kopi-lane",
      status: "draft",
      startDate: addDays(TODAY, 7),
      endDate: addDays(TODAY, 30),
      createdAt: addDays(TODAY, -2),
      coverImage: unsplash("1511920170033-f8396924c348"),
      task: {
        ...tastingTask,
        experience: "A 40-minute latte-art class with our barista",
        reward: { type: "fixed", amount: 150 },
        slots: 2,
        visitTimes: "Weekdays 15:00–17:00",
        mustInclude: "",
        applyDeadline: addDays(TODAY, 14),
        draftDue: addDays(TODAY, 21),
        publishDue: addDays(TODAY, 24),
        recruiting: false,
      },
    },
    {
      id: "act-lunch",
      kind: "task",
      title: { zh: "工作日午餐打卡", en: "Weekday lunch check-in" },
      storeId: "kopi-lane",
      status: "ended",
      startDate: addDays(TODAY, -40),
      endDate: addDays(TODAY, -18),
      createdAt: addDays(TODAY, -40),
      coverImage: unsplash("1546069901-ba9599a7e63c"),
      task: {
        ...tastingTask,
        experience: "One lunch set",
        reward: { type: "fixed", amount: 150 },
        slots: 2,
        visitTimes: "Weekdays 12:00–14:00",
        platform: "tiktok",
        format: "short_video",
        applyDeadline: addDays(TODAY, -30),
        draftDue: addDays(TODAY, -25),
        publishDue: addDays(TODAY, -20),
        recruiting: false,
      },
    },
    {
      id: "act-anniv",
      kind: "campaign",
      title: { zh: "开业一周年", en: "First anniversary" },
      storeId: "kopi-lane",
      status: "ended",
      objective: "foot_traffic",
      startDate: addDays(TODAY, -75),
      endDate: addDays(TODAY, -45),
      createdAt: addDays(TODAY, -80),
      coverImage: unsplash("1501339847302-ac426a4a7cbb"),
      brief: { ...sampleBrief, reward: { type: "fixed", amount: 500 } },
      candidates: [],
      targetCount: 20,
    },
  ];
}

function collab(
  id: string,
  activityId: string,
  handle: string,
  source: Collaboration["source"],
  stage: Collaboration["stage"],
  due: number,
  extra: Partial<Collaboration> = {},
): Collaboration {
  const creatorId = byHandle(handle);
  const profile = getProfile(creatorId);
  const history = extra.history ?? [{ at: addDays(TODAY, -10), key: source === "invite" ? "invited" : "applied" }];
  return {
    id,
    activityId,
    creatorId,
    source,
    stage,
    due: addDays(TODAY, due),
    updatedAt: history[history.length - 1].at,
    // Library bloggers have no quote: seeded fees are set explicitly (RM 600 unless given).
    fee: { type: "fixed", amount: profile.quote ? Math.round((profile.quote.min + 50) / 50) * 50 : 600 },
    visitSlot: "Weekdays 11:30–14:00",
    draftVersion: 0,
    ...extra,
    history,
  };
}

const TASTING_FEE: Reward = { type: "experience", item: "Set for two", detail: "(1 set, weekends only, for two)" };

export function seedCollabs(): Collaboration[] {
  // Library bloggers have no work samples: their seeded drafts use café stock photos.
  const draft = (handle: string, k = 0) => getProfile(byHandle(handle)).recentWorks[k]?.image ?? workImage("cafe", handle, k);
  return [
    collab("co-1", "act-oat", "mia.tandian", "invite", "in_review", 0, {
      draftVersion: 2,
      draftImage: draft("mia.tandian"),
      history: [
        { at: addDays(TODAY, -10), key: "invited" },
        { at: addDays(TODAY, -9), key: "quoted", params: { amount: 700 } },
        { at: addDays(TODAY, -9), key: "quote_confirmed" },
        { at: addDays(TODAY, -6), key: "visited" },
        { at: addDays(TODAY, -3), key: "draft_submitted", params: { version: 1 } },
        { at: addDays(TODAY, -2), key: "changes_requested", params: { note: "Please show the oat latte in the first 3 seconds" } },
        { at: addDays(TODAY, -1), key: "draft_submitted", params: { version: 2 } },
      ],
    }),
    collab("co-2", "act-oat", "nrasyknzk", "invite", "awaiting_publish", 2, {
      draftVersion: 1,
      draftImage: draft("nrasyknzk"),
      history: [
        { at: addDays(TODAY, -10), key: "invited" },
        { at: addDays(TODAY, -8), key: "accepted" },
        { at: addDays(TODAY, -5), key: "visited" },
        { at: addDays(TODAY, -2), key: "draft_submitted", params: { version: 1 } },
        { at: addDays(TODAY, -1), key: "approved" },
      ],
    }),
    collab("co-3", "act-oat", "adamhazly", "invite", "awaiting_visit", 3, {
      history: [{ at: addDays(TODAY, -10), key: "invited" }, { at: addDays(TODAY, -6), key: "accepted" }],
    }),
    collab("co-4", "act-oat", "qtqie._", "invite", "awaiting_reply", 1, { fee: { type: "creator_quote", min: 500, amount: 800 } }),
    collab("co-12", "act-oat", "sarahjuliafoodie", "invite", "quoted", 1, {
      fee: { type: "creator_quote", min: 500, amount: 800 },
      quote: 750,
      history: [{ at: addDays(TODAY, -4), key: "invited" }, { at: addDays(TODAY, -1), key: "quoted", params: { amount: 750 } }],
    }),
    collab("co-5", "act-oat", "rajafijajuga", "invite", "awaiting_check", 1, {
      draftVersion: 1,
      draftImage: draft("rajafijajuga"),
      postUrl: "https://www.tiktok.com/@rajafijajuga/video/7311029384756",
      history: [
        { at: addDays(TODAY, -10), key: "invited" },
        { at: addDays(TODAY, -9), key: "accepted" },
        { at: addDays(TODAY, -7), key: "visited" },
        { at: addDays(TODAY, -5), key: "draft_submitted", params: { version: 1 } },
        { at: addDays(TODAY, -4), key: "approved" },
        { at: addDays(TODAY, -1), key: "link_submitted" },
      ],
    }),
    collab("co-6", "act-oat", "irfan.azlan", "invite", "done", -2, {
      draftVersion: 1,
      draftImage: draft("irfan.azlan"),
      postUrl: "https://www.tiktok.com/@irfan.azlan/video/7310987654321",
      history: [
        { at: addDays(TODAY, -10), key: "invited" },
        { at: addDays(TODAY, -9), key: "accepted" },
        { at: addDays(TODAY, -8), key: "visited" },
        { at: addDays(TODAY, -6), key: "draft_submitted", params: { version: 1 } },
        { at: addDays(TODAY, -5), key: "approved" },
        { at: addDays(TODAY, -3), key: "link_submitted" },
        { at: addDays(TODAY, -2), key: "link_accepted" },
      ],
    }),
    collab("co-7", "act-tasting", "izzah88_", "application", "in_review", 1, {
      fee: TASTING_FEE,
      visitSlot: "Saturday 11:00",
      draftVersion: 1,
      draftImage: draft("izzah88_"),
      history: [
        { at: addDays(TODAY, -3), key: "applied" },
        { at: addDays(TODAY, -3), key: "application_accepted" },
        { at: addDays(TODAY, -2), key: "visited" },
        { at: addDays(TODAY, 0), key: "draft_submitted", params: { version: 1 } },
      ],
    }),
    collab("co-8", "act-lunch", "syafiqahrkayy", "application", "done", -25, {
      fee: { type: "fixed", amount: 150 },
      draftVersion: 1,
      draftImage: draft("syafiqahrkayy"),
      postUrl: "https://www.tiktok.com/@syafiqahrkayy/video/7301122334455",
      history: [{ at: addDays(TODAY, -38), key: "applied" }, { at: addDays(TODAY, -21), key: "link_accepted" }],
    }),
    collab("co-9", "act-lunch", "rajafijajuga", "application", "done", -24, {
      fee: { type: "fixed", amount: 150 },
      draftVersion: 1,
      draftImage: draft("rajafijajuga", 1),
      postUrl: "https://www.tiktok.com/@rajafijajuga/video/7301122334456",
      history: [{ at: addDays(TODAY, -37), key: "applied" }, { at: addDays(TODAY, -20), key: "link_accepted" }],
    }),
    collab("co-10", "act-anniv", "bioxloh", "invite", "done", -50, {
      fee: { type: "fixed", amount: 500 },
      draftVersion: 1,
      draftImage: draft("bioxloh"),
      postUrl: "https://www.instagram.com/reel/C0bioxloh01/",
      history: [{ at: addDays(TODAY, -70), key: "invited" }, { at: addDays(TODAY, -48), key: "link_accepted" }],
    }),
    // Mia (the demo creator account) also has a fresh invite that asks for a quote, and a finished job.
    collab("co-13", "act-brunch", "mia.tandian", "invite", "awaiting_reply", 2, {
      fee: { type: "creator_quote", min: 700, amount: 1100 },
      visitSlot: "Saturday 10:00–14:00",
      history: [{ at: addDays(TODAY, -1), key: "invited" }],
    }),
    collab("co-14", "act-anniv", "mia.tandian", "invite", "done", -52, {
      fee: { type: "fixed", amount: 500 },
      draftVersion: 1,
      draftImage: draft("mia.tandian", 1),
      postUrl: "https://www.tiktok.com/@mia.tandian/video/7290001112225",
      history: [{ at: addDays(TODAY, -72), key: "invited" }, { at: addDays(TODAY, -50), key: "link_accepted" }],
    }),
    collab("co-11", "act-anniv", "makantherapy", "invite", "done", -48, {
      fee: { type: "fixed", amount: 500 },
      draftVersion: 2,
      draftImage: draft("makantherapy"),
      postUrl: "https://www.instagram.com/reel/C0makanth01/",
      history: [{ at: addDays(TODAY, -70), key: "invited" }, { at: addDays(TODAY, -46), key: "link_accepted" }],
    }),
  ];
}

/** A few conversations so the 消息 module isn't empty on first open. Times are Malaysia time. */
export function seedMessages(): Message[] {
  const m = (id: string, handle: string, from: Message["from"], day: number, time: string, text: string): Message => ({
    id,
    creatorId: byHandle(handle),
    from,
    text,
    at: new Date(`${addDays(TODAY, day)}T${time}:00+08:00`).toISOString(),
  });
  return [
    m("m-1", "mia.tandian", "merchant", -2, "16:40", "Hi Mia! v1 looks great. Could the oat latte appear in the first 3 seconds? It's the product we're pushing this time."),
    m("m-2", "mia.tandian", "creator", -2, "17:05", "Got it! I'll open with the latte-art close-up and send v2 tomorrow."),
    m("m-3", "mia.tandian", "creator", -1, "20:12", "v2 is in. Does the pacing work for you?"),
    m("m-4", "nrasyknzk", "merchant", -1, "11:20", "Syikin, the final cut is approved. Thursday 7–9 PM works best for posting. Is that OK?"),
    m("m-5", "nrasyknzk", "creator", -1, "11:48", "Sure, I'll post it Thursday at 8."),
    m("m-6", "sarahjuliafoodie", "creator", 0, "09:15", "Hi! My quote is RM 750 for one TikTok video with a pinned comment, or RM 650 without the pin."),
  ];
}

export function seedApplications(): Application[] {
  const app = (id: string, handle: string, note: Text, slot: Text): Application => ({
    id,
    activityId: "act-tasting",
    creatorId: byHandle(handle),
    note,
    slot,
    status: "pending",
    termsVersion: 1,
    createdAt: addDays(TODAY, -1),
  });
  return [
    { ...app("ap-0", "izzah88_", { zh: "周六上午可以来。", en: "I can come on Saturday morning." }, { zh: "周六 11:00", en: "Saturday 11 AM" }), status: "accepted", collabId: "co-7", createdAt: addDays(TODAY, -3) },
    app("ap-1", "jazlynleong", { zh: "我常拍周末早午餐，粉丝多是附近大学生。", en: "I often film weekend brunch; many followers are students nearby." }, { zh: "本周六 11:00", en: "This Saturday 11 AM" }),
    app("ap-2", "蓉蓉呀", { zh: "可以和朋友一起来，拍一条双人试吃。", en: "I can come with a friend and film a tasting for two." }, { zh: "本周日 13:00", en: "This Sunday 1 PM" }),
    app("ap-3", "waiherng48", { zh: "想重点拍你们的特调和店里的光线。", en: "I'd like to focus on your signature drinks and the light in the store." }, { zh: "下周六下午", en: "Next Saturday afternoon" }),
  ];
}

/** Pool used by "simulate a new application". */
export const APPLICANT_POOL = ["jeannetannn", "chiitiennnn", "ashhybashy", "hanamarcianoloy", "wafflewongg", "bitenjoylife"].map(byHandle);

export { c as creatorById };
