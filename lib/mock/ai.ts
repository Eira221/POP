// Deterministic stand-ins for the AI services. Pure and synchronous so they can
// power both lib/api.ts (with simulated latency) and the instant homepage demo.

import type {
  AudienceSegment,
  BriefField,
  Category,
  CampaignGoal,
  City,
  Creator,
  CreatorMatch,
  Gender,
  MatchReason,
  Package,
  PackageTier,
  ParsedBrief,
  Platform,
} from "@/types";
import { creators as allCreators } from "./creators";

const AREAS: { pattern: RegExp; area: string; city: City }[] = [
  { pattern: /bangsar/i, area: "Bangsar", city: "kuala-lumpur" },
  { pattern: /mont\s?kiara/i, area: "Mont Kiara", city: "kuala-lumpur" },
  { pattern: /bukit\s?bintang/i, area: "Bukit Bintang", city: "kuala-lumpur" },
  { pattern: /klcc/i, area: "KLCC", city: "kuala-lumpur" },
  { pattern: /ttdi/i, area: "TTDI", city: "kuala-lumpur" },
  { pattern: /damansara/i, area: "Damansara", city: "kuala-lumpur" },
  { pattern: /petaling\s?jaya|\bpj\b|八打灵/i, area: "Petaling Jaya", city: "kuala-lumpur" },
  { pattern: /cheras|蕉赖/i, area: "Cheras", city: "kuala-lumpur" },
  { pattern: /subang/i, area: "Subang", city: "kuala-lumpur" },
  { pattern: /george\s?town|乔治市/i, area: "George Town", city: "penang" },
  { pattern: /gurney|葛尼/i, area: "Gurney", city: "penang" },
  { pattern: /tanjung\s?bungah/i, area: "Tanjung Bungah", city: "penang" },
  { pattern: /mount\s?austin/i, area: "Mount Austin", city: "johor-bahru" },
  { pattern: /danga\s?bay/i, area: "Danga Bay", city: "johor-bahru" },
];

const CITIES: { pattern: RegExp; city: City }[] = [
  { pattern: /penang|pulau pinang|槟城|槟榔屿/i, city: "penang" },
  { pattern: /johor|\bjb\b|新山|柔佛/i, city: "johor-bahru" },
  { pattern: /kuala\s?lumpur|\bkl\b|吉隆坡/i, city: "kuala-lumpur" },
];

const CATEGORIES: { pattern: RegExp; category: Category }[] = [
  { pattern: /nail|manicure|kuku|美甲/i, category: "nails" },
  { pattern: /hair|salon|barber|rambut|gunting|美发|理发|发廊/i, category: "hair" },
  { pattern: /dessert|cake|bakery|pastry|patisserie|ice\s?cream|pencuci mulut|kek|roti|甜品|甜点|蛋糕|烘焙|面包/i, category: "dessert" },
  { pattern: /caf[eé]|kafe|coffee|kopi|咖啡/i, category: "cafe" },
  { pattern: /restaurant|restoran|kedai makan|ramen|noodle|mee|bistro|food|makanan|dining|餐厅|餐馆|拉面|火锅|饭|面馆|美食/i, category: "restaurant" },
  { pattern: /beauty|kecantikan|skincare|facial|spa|美容|护肤|美业/i, category: "beauty" },
  { pattern: /fashion|boutique|clothing|outfit|服装|穿搭|女装/i, category: "fashion" },
  { pattern: /gym|fitness|yoga|pilates|健身|瑜伽/i, category: "fitness" },
  { pattern: /shop|store|retail|零售|门店|商店/i, category: "retail" },
];

const PLATFORMS: { pattern: RegExp; platform: Platform }[] = [
  { pattern: /xiaohongshu|rednote|\bxhs\b|小红书/i, platform: "xiaohongshu" },
  { pattern: /tiktok|抖音/i, platform: "tiktok" },
  { pattern: /instagram|\big\b|ins\b/i, platform: "instagram" },
];

const GOALS: { pattern: RegExp; goal: CampaignGoal }[] = [
  { pattern: /open|grand opening|pembukaan|\bbuka\b|开业|新开|开一家|开店/i, goal: "opening" },
  { pattern: /launch|pelancaran|new (menu|product|item)|menu baharu|produk baharu|新品|上新/i, goal: "launch" },
  { pattern: /festive|raya|cny|chinese new year|christmas|deepavali|节日|新年|圣诞|开斋/i, goal: "festive" },
];

const SEGMENTS: { pattern: RegExp; segment: AudienceSegment }[] = [
  { pattern: /student|university|pelajar|universiti|学生|大学生/i, segment: "students" },
  { pattern: /office|professional|working|pejabat|上班族|白领/i, segment: "professionals" },
  { pattern: /famil|keluarga|kids|parents|家庭|亲子|宝妈/i, segment: "families" },
  { pattern: /tourist|visitor|pelancong|singapore|游客|新加坡/i, segment: "tourists" },
];

const CATEGORY_AUDIENCE: Record<Category, { gender: Gender; ageMin: number; ageMax: number }> = {
  dessert: { gender: "female", ageMin: 20, ageMax: 30 },
  cafe: { gender: "all", ageMin: 20, ageMax: 35 },
  restaurant: { gender: "all", ageMin: 20, ageMax: 40 },
  beauty: { gender: "female", ageMin: 20, ageMax: 35 },
  nails: { gender: "female", ageMin: 18, ageMax: 30 },
  hair: { gender: "female", ageMin: 20, ageMax: 35 },
  fashion: { gender: "female", ageMin: 18, ageMax: 30 },
  retail: { gender: "all", ageMin: 20, ageMax: 40 },
  fitness: { gender: "all", ageMin: 20, ageMax: 35 },
  lifestyle: { gender: "all", ageMin: 20, ageMax: 35 },
};

function parseBudget(text: string): number | undefined {
  // A "k" counts as thousand only on its own: "RM 3,000, kebanyakannya" is 3,000, not 3,000,000.
  const t = text.replace(/,/g, "");
  const rm = t.match(/(?:rm|myr|预算|budget)\s*:?\s*(\d+(?:\.\d+)?)\s*(k(?![a-z])|千|万)?/i);
  const suffix = t.match(/(\d+(?:\.\d+)?)\s*(k(?![a-z])|千|万|令吉|ringgit)/i);
  const m = rm ?? suffix;
  if (!m) return undefined;
  let value = parseFloat(m[1]);
  const unit = (m[2] ?? "").toLowerCase();
  if (unit === "k" || unit === "千") value *= 1000;
  if (unit === "万") value *= 10000;
  if (!Number.isFinite(value) || value < 100) return undefined;
  return Math.round(value);
}

function parseAudience(text: string) {
  let gender: Gender | undefined;
  if (/female|women|woman|girls|ladies|wanita|perempuan|女性|女生|女孩|姐妹/i.test(text)) gender = "female";
  else if (/\bmale\b|\bmen\b|guys|lelaki|男性|男生/i.test(text)) gender = "male";
  const age = text.match(/(\d{2})\s*(?:-|–|—|to|~|至|到)\s*(\d{2})/);
  const segment = SEGMENTS.find((s) => s.pattern.test(text))?.segment;
  return {
    gender,
    ageMin: age ? Number(age[1]) : undefined,
    ageMax: age ? Number(age[2]) : undefined,
    segment,
  };
}

let briefCounter = 0;

export function parseBriefSync(text: string, id?: string): ParsedBrief {
  const detected: BriefField[] = [];

  const areaHit = AREAS.find((a) => a.pattern.test(text));
  const cityHit = CITIES.find((c) => c.pattern.test(text));
  const city: City = areaHit?.city ?? cityHit?.city ?? "kuala-lumpur";
  if (areaHit || cityHit) detected.push("location");

  const categoryHit = CATEGORIES.find((c) => c.pattern.test(text));
  const category: Category = categoryHit?.category ?? "cafe";
  if (categoryHit) detected.push("category");

  const platforms = PLATFORMS.filter((p) => p.pattern.test(text)).map((p) => p.platform);
  if (platforms.length) detected.push("platforms");

  const budget = parseBudget(text);
  if (budget) detected.push("budget");

  const aud = parseAudience(text);
  if (aud.gender || aud.ageMin || aud.segment) detected.push("audience");
  const base = CATEGORY_AUDIENCE[category];

  const goalHit = GOALS.find((g) => g.pattern.test(text));
  if (goalHit) detected.push("goal");

  briefCounter += 1;
  return {
    id: id ?? `b${Date.now().toString(36)}${briefCounter}`,
    text,
    createdAt: new Date().toISOString(),
    city,
    area: areaHit?.area,
    category,
    platforms: platforms.length ? platforms : ["xiaohongshu", "instagram"],
    budget: budget ?? 3000,
    audience: {
      gender: aud.gender ?? base.gender,
      ageMin: aud.ageMin ?? base.ageMin,
      ageMax: aud.ageMax ?? base.ageMax,
      segment: aud.segment,
    },
    goal: goalHit?.goal ?? "awareness",
    detected,
  };
}

const RELATED: Partial<Record<Category, Category[]>> = {
  dessert: ["cafe", "lifestyle"],
  cafe: ["dessert", "lifestyle"],
  restaurant: ["cafe", "lifestyle"],
  nails: ["beauty"],
  beauty: ["nails", "hair", "lifestyle"],
  hair: ["beauty"],
  fashion: ["retail", "lifestyle", "beauty"],
  retail: ["fashion", "lifestyle"],
  fitness: ["lifestyle"],
  lifestyle: ["cafe", "fashion"],
};

export function matchCreatorsSync(brief: ParsedBrief, pool: Creator[] = allCreators): CreatorMatch[] {
  const perCreatorBudget = brief.budget / 3;

  const scored = pool.map((creator) => {
    let score = 28;
    const reasons: MatchReason[] = [];

    if (creator.city === brief.city) {
      score += 22;
      reasons.push(brief.area ? { code: "nearby_area", params: { area: brief.area } } : { code: "same_city", params: { city: brief.city } });
    }

    if (creator.categories.includes(brief.category)) {
      score += 20;
      reasons.push({ code: "category_fit", params: { category: brief.category } });
    } else if (RELATED[brief.category]?.some((c) => creator.categories.includes(c))) {
      score += 9;
    }

    const sharedPlatforms = creator.platforms.filter((p) => brief.platforms.includes(p));
    if (sharedPlatforms.length) {
      score += 6 + sharedPlatforms.length * 3;
      reasons.push({ code: "platform_fit", params: { platform: sharedPlatforms[0] } });
    }

    // Library bloggers have no audience, engagement, price or follower numbers: those checks are skipped.
    const aud = creator.audience;
    const genderOk = !!aud && (brief.audience.gender === "all" || aud.gender === brief.audience.gender || aud.gender === "all");
    const ageOverlap = aud ? Math.min(aud.ageMax, brief.audience.ageMax) - Math.max(aud.ageMin, brief.audience.ageMin) : 0;
    if (genderOk && ageOverlap >= 5) {
      score += 7;
      reasons.push({ code: "audience_fit", params: { min: brief.audience.ageMin, max: brief.audience.ageMax, gender: brief.audience.gender } });
    }

    if (creator.engagementRate != null && creator.engagementRate >= 0.075) {
      score += 6;
      reasons.push({ code: "high_engagement", params: { rate: Math.round(creator.engagementRate * 1000) / 10 } });
    }

    const mid = creator.priceRange ? (creator.priceRange.min + creator.priceRange.max) / 2 : undefined;
    if (mid == null) {
      // unknown price: neither bonus nor penalty
    } else if (mid <= perCreatorBudget) {
      score += 5;
      reasons.push({ code: "budget_fit" });
    } else if (mid > brief.budget) {
      score -= 14;
    }

    if (creator.followers != null && creator.followers > 150000) reasons.push({ code: "big_reach", params: { followers: creator.followers } });

    // Tiny deterministic jitter so ties don't look robotic.
    const jitter = (creator.handle.length * 7 + (creator.followers ?? creator.name.length)) % 5;
    return { creator, score: Math.max(42, Math.min(98, score + jitter)), reasons: reasons.slice(0, 3) };
  });

  return scored.sort((a, b) => b.score - a.score);
}

const TIER_RATIONALE: Record<PackageTier, { en: string; zh: string }> = {
  starter: {
    en: "Two local voices with loyal followings. A careful first step that keeps most of your budget in reserve.",
    zh: "两位粉丝黏性高的本地达人，用较少预算稳稳迈出第一步。",
  },
  balanced: {
    en: "The best mix of fit and reach for this brief: creators your audience already trusts, at a price that leaves room for a second wave.",
    zh: "契合度和触达最均衡的组合：你的目标人群本来就信任这些达人，预算还留有第二波的空间。",
  },
  spotlight: {
    en: "Larger accounts across all three platforms, for when you want the whole city talking in the same week.",
    zh: "覆盖三个平台的大号组合，适合希望一周内全城都在讨论你的时候。",
  },
};

/** 0 when the creator has no price (library bloggers): the page then says the price is to be quoted. */
const midPrice = (c: Creator) => (c.priceRange ? Math.round((c.priceRange.min + c.priceRange.max) / 2 / 50) * 50 : 0);

function audienceMix(list: Creator[]) {
  const totals: Record<Platform, number> = { xiaohongshu: 0, tiktok: 0, instagram: 0, youtube: 0 };
  list.forEach((c) => c.platforms.forEach((p) => (totals[p] += (c.followers ?? 0) / c.platforms.length)));
  const sum = Object.values(totals).reduce((a, b) => a + b, 0) || 1;
  return (Object.keys(totals) as Platform[])
    .map((key) => ({ key, share: Math.round((totals[key] / sum) * 100) / 100 }))
    .filter((s) => s.share > 0);
}

/**
 * Builds the three packages from the top matches.
 * Spotlight takes the largest accounts, Balanced the best-scoring of the rest,
 * Starter the most affordable remaining ones.
 */
export function generatePackagesSync(briefId: string, matches: CreatorMatch[]): Package[] {
  const top = matches.slice(0, 8).map((m) => m.creator);
  const byFollowers = [...top].sort((a, b) => (b.followers ?? 0) - (a.followers ?? 0));
  const spotlight = byFollowers.slice(0, 3);
  const rest = top.filter((c) => !spotlight.includes(c));
  const balanced = rest.slice(0, 3);
  const starter = rest.slice(3).sort((a, b) => midPrice(a) - midPrice(b)).slice(0, 2);

  const build = (tier: PackageTier, list: Creator[], reachFactor: number): Package => ({
    id: `${briefId}-${tier}`,
    briefId,
    tier,
    creators: list,
    totalPrice: list.reduce((s, c) => s + midPrice(c), 0),
    estReach: Math.round(list.reduce((s, c) => s + (c.followers ?? 0) * reachFactor * (1 + (c.engagementRate ?? 0) * 4), 0) / 100) * 100,
    audienceMix: audienceMix(list),
    aiRationale: TIER_RATIONALE[tier],
    recommended: tier === "balanced",
  });

  return [build("starter", starter, 0.55), build("balanced", balanced, 0.62), build("spotlight", spotlight, 0.7)];
}
