import type {
  Campaign,
  CreatorInvite,
  Deliverable,
  DeliverableStatus,
  Merchant,
  Metrics,
  PackageTier,
  Platform,
} from "@/types";
import { creators, getCreatorById, img } from "./creators";

const merchants: Record<string, Merchant> = {
  kumo: { name: "Kumo Dessert Bar", category: "dessert", city: "kuala-lumpur", area: "Bangsar", logo: img("kumo-logo") },
  lune: { name: "Lune Nail Studio", category: "nails", city: "penang", area: "George Town", logo: img("lune-logo") },
  hikari: { name: "Hikari Ramen House", category: "restaurant", city: "johor-bahru", area: "Mount Austin", logo: img("hikari-logo") },
  sambal: { name: "Sambal & Co.", category: "restaurant", city: "kuala-lumpur", area: "TTDI", logo: img("sambal-logo") },
  ombak: { name: "Ombak Coffee", category: "cafe", city: "penang", area: "Tanjung Bungah", logo: img("ombak-logo") },
  bloom: { name: "Bloom Hair Atelier", category: "hair", city: "kuala-lumpur", area: "Mont Kiara", logo: img("bloom-logo") },
  pasar: { name: "Pasar Thrift", category: "fashion", city: "johor-bahru", area: "Danga Bay", logo: img("pasar-logo") },
  tepi: { name: "Tepi Bakehouse", category: "dessert", city: "penang", area: "Gurney", logo: img("tepi-logo") },
  stride: { name: "Stride Pilates", category: "fitness", city: "kuala-lumpur", area: "Damansara", logo: img("stride-logo") },
};

const STATUSES: DeliverableStatus[] = ["briefed", "confirmed", "in_review", "scheduled", "published", "completed"];

function makeDeliverables(campaignId: string, creatorIds: string[], statuses: DeliverableStatus[], due: string): Deliverable[] {
  return creatorIds.map((creatorId, i) => {
    const c = getCreatorById(creatorId)!;
    const status = statuses[i % statuses.length];
    const published = STATUSES.indexOf(status) >= STATUSES.indexOf("published");
    const platform: Platform = c.platforms[0];
    return {
      id: `${campaignId}-d${i + 1}`,
      campaignId,
      creatorId,
      platform,
      status,
      previewImage: STATUSES.indexOf(status) >= STATUSES.indexOf("in_review") ? c.coverImages[i % c.coverImages.length] : undefined,
      postUrl: published ? `https://www.${platform === "xiaohongshu" ? "xiaohongshu.com/explore" : platform === "tiktok" ? "tiktok.com/@" + c.handle + "/video" : "instagram.com/p"}/${campaignId}${i}` : undefined,
      dueDate: due,
      fee: Math.round(((c.priceRange?.min ?? 0) + (c.priceRange?.max ?? 0)) / 2 / 50) * 50,
    };
  });
}

function campaign(
  id: string,
  merchantKey: keyof typeof merchants,
  title: { en: string; zh: string },
  opts: {
    goal: Campaign["goal"];
    stage: Campaign["stage"];
    status: Campaign["status"];
    tier: PackageTier;
    start: string;
    end: string;
    creatorIds: string[];
    statuses: DeliverableStatus[];
    cover: string;
    story?: Campaign["story"];
  },
): Campaign {
  const deliverables = makeDeliverables(id, opts.creatorIds, opts.statuses, opts.end);
  return {
    id,
    title,
    merchant: merchants[merchantKey],
    goal: opts.goal,
    stage: opts.stage,
    status: opts.status,
    tier: opts.tier,
    budget: deliverables.reduce((s, d) => s + d.fee, 0),
    startDate: opts.start,
    endDate: opts.end,
    creatorIds: opts.creatorIds,
    deliverables,
    coverImage: img(opts.cover),
    story: opts.story,
  };
}

export const campaigns: Campaign[] = [
  // In progress
  campaign("cmp-kumo", "kumo", { en: "Kumo grand opening", zh: "Kumo 开业" }, {
    goal: "opening", stage: "creating", status: "active", tier: "balanced",
    start: "2026-11-24", end: "2026-12-20",
    creatorIds: ["c01", "c04", "c10"], statuses: ["published", "in_review", "confirmed"], cover: "dessert-bar",
  }),
  campaign("cmp-lune", "lune", { en: "Lune festive nail sets", zh: "Lune 节日美甲" }, {
    goal: "festive", stage: "publishing", status: "active", tier: "starter",
    start: "2026-11-15", end: "2026-12-12",
    creatorIds: ["c19", "c25"], statuses: ["scheduled", "published"], cover: "nails-festive",
  }),
  campaign("cmp-hikari", "hikari", { en: "Hikari opening week", zh: "Hikari 开业周" }, {
    goal: "opening", stage: "briefing", status: "active", tier: "spotlight",
    start: "2026-12-01", end: "2026-12-28",
    creatorIds: ["c31", "c35", "c40"], statuses: ["briefed", "confirmed", "briefed"], cover: "ramen-bowl",
  }),

  // Completed (case studies)
  campaign("cmp-sambal", "sambal", { en: "Sambal & Co. lunch menu", zh: "Sambal & Co. 午市菜单" }, {
    goal: "launch", stage: "done", status: "completed", tier: "balanced",
    start: "2026-08-04", end: "2026-08-31",
    creatorIds: ["c03", "c07", "c14"], statuses: ["completed"], cover: "nasi-lemak",
    story: {
      before: { en: "A quiet lunch crowd and almost no presence online.", zh: "午市冷清，线上几乎没有声量。" },
      after: { en: "A queue at noon on weekdays within three weeks.", zh: "三周后工作日中午开始排队。" },
      highlights: [
        { label: { en: "Reach", zh: "触达" }, value: "412K" },
        { label: { en: "Weekday covers", zh: "工作日客流" }, value: "+38%" },
        { label: { en: "Cost per visit", zh: "单次到店成本" }, value: "RM 2.10" },
      ],
    },
  }),
  campaign("cmp-ombak", "ombak", { en: "Ombak seaside reopening", zh: "Ombak 海边重开" }, {
    goal: "opening", stage: "done", status: "completed", tier: "starter",
    start: "2026-07-01", end: "2026-07-25",
    creatorIds: ["c20", "c28"], statuses: ["completed"], cover: "seaside-coffee",
    story: {
      before: { en: "Reopened after renovation, but regulars didn't know.", zh: "装修后重开，熟客都不知道。" },
      after: { en: "Weekend tables fully booked for a month.", zh: "之后一个月周末全部订满。" },
      highlights: [
        { label: { en: "Reach", zh: "触达" }, value: "96K" },
        { label: { en: "Saves", zh: "收藏" }, value: "3.4K" },
        { label: { en: "Budget", zh: "预算" }, value: "RM 1,650" },
      ],
    },
  }),
  campaign("cmp-bloom", "bloom", { en: "Bloom colour season", zh: "Bloom 染发季" }, {
    goal: "awareness", stage: "done", status: "completed", tier: "balanced",
    start: "2026-06-02", end: "2026-06-30",
    creatorIds: ["c11", "c15", "c05"], statuses: ["completed"], cover: "hair-colour",
    story: {
      before: { en: "Fully booked on weekends, empty on weekdays.", zh: "周末爆满，工作日空闲。" },
      after: { en: "Weekday bookings doubled with a creator code.", zh: "达人专属码让工作日预约翻倍。" },
      highlights: [
        { label: { en: "Reach", zh: "触达" }, value: "158K" },
        { label: { en: "Bookings", zh: "预约" }, value: "2.1×" },
        { label: { en: "Engagement", zh: "互动率" }, value: "7.8%" },
      ],
    },
  }),
  campaign("cmp-pasar", "pasar", { en: "Pasar Thrift weekend market", zh: "Pasar 古着周末市集" }, {
    goal: "awareness", stage: "done", status: "completed", tier: "spotlight",
    start: "2026-05-05", end: "2026-05-30",
    creatorIds: ["c34", "c38", "c42"], statuses: ["completed"], cover: "thrift-rack",
    story: {
      before: { en: "Known only to a small group of regulars.", zh: "只有一小群熟客知道。" },
      after: { en: "Visitors from Singapore every weekend.", zh: "每个周末都有新加坡游客来。" },
      highlights: [
        { label: { en: "Reach", zh: "触达" }, value: "286K" },
        { label: { en: "New visitors", zh: "新客" }, value: "1.2K" },
        { label: { en: "Comments", zh: "评论" }, value: "940" },
      ],
    },
  }),
  campaign("cmp-tepi", "tepi", { en: "Tepi Bakehouse croissant launch", zh: "Tepi 可颂上新" }, {
    goal: "launch", stage: "done", status: "completed", tier: "starter",
    start: "2026-04-07", end: "2026-04-28",
    creatorIds: ["c16", "c23"], statuses: ["completed"], cover: "croissant",
    story: {
      before: { en: "A new croissant nobody had tried yet.", zh: "一款还没人尝过的新可颂。" },
      after: { en: "Sold out by 11 AM for two weeks straight.", zh: "连续两周上午 11 点前售罄。" },
      highlights: [
        { label: { en: "Reach", zh: "触达" }, value: "74K" },
        { label: { en: "Saves", zh: "收藏" }, value: "5.1K" },
        { label: { en: "Sell-out days", zh: "售罄天数" }, value: "14" },
      ],
    },
  }),
  campaign("cmp-stride", "stride", { en: "Stride first-class-free", zh: "Stride 首课免费" }, {
    goal: "awareness", stage: "done", status: "completed", tier: "balanced",
    start: "2026-03-02", end: "2026-03-29",
    creatorIds: ["c09", "c02", "c13"], statuses: ["completed"], cover: "pilates-studio",
    story: {
      before: { en: "A new studio competing with three gyms nearby.", zh: "新工作室，附近有三家健身房竞争。" },
      after: { en: "Trial classes filled for the whole month.", zh: "整月体验课全部约满。" },
      highlights: [
        { label: { en: "Reach", zh: "触达" }, value: "203K" },
        { label: { en: "Trial sign-ups", zh: "体验课报名" }, value: "318" },
        { label: { en: "Members", zh: "转化会员" }, value: "64" },
      ],
    },
  }),
];

// Simple seeded random so metrics are stable between reloads.
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function buildMetrics(c: Campaign): Metrics {
  const rand = seeded(c.id);
  const start = new Date(c.startDate);
  const days = c.status === "completed" ? 21 : 10;
  const peak = c.status === "completed" ? 1 : 0.6;

  const daily = Array.from({ length: days }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const curve = Math.sin(((i + 1) / days) * Math.PI * 0.9) * peak + 0.15;
    const reach = Math.round((4000 + rand() * 9000) * curve * 3);
    return { date: d.toISOString().slice(0, 10), reach, engagement: Math.round(reach * (0.05 + rand() * 0.03)) };
  });

  const byCreator = c.creatorIds.map((id) => {
    const cr = getCreatorById(id)!;
    const reach = Math.round((cr.followers ?? 0) * (0.4 + rand() * 0.5) * peak);
    const engagement = Math.round(reach * (cr.engagementRate ?? 0));
    return { creatorId: id, reach, engagement, saves: Math.round(engagement * 0.32), comments: Math.round(engagement * 0.08) };
  });

  const platformReach: Record<Platform, number> = { xiaohongshu: 0, tiktok: 0, instagram: 0, youtube: 0 };
  c.deliverables.forEach((d) => {
    platformReach[d.platform] += byCreator.find((b) => b.creatorId === d.creatorId)?.reach ?? 0;
  });

  const totals = byCreator.reduce(
    (t, b) => ({ reach: t.reach + b.reach, engagement: t.engagement + b.engagement, saves: t.saves + b.saves, comments: t.comments + b.comments }),
    { reach: 0, engagement: 0, saves: 0, comments: 0 },
  );
  const done = c.deliverables.filter((d) => d.status === "published" || d.status === "completed").length;

  return {
    campaignId: c.id,
    totals: { ...totals, completionRate: c.deliverables.length ? done / c.deliverables.length : 0 },
    daily,
    byCreator,
    byPlatform: (Object.keys(platformReach) as Platform[]).map((platform) => ({ platform, reach: platformReach[platform] })).filter((p) => p.reach > 0),
    aiInsights: [
      {
        en: "Saves ran ahead of likes, which usually means people plan to visit, not just scroll past.",
        zh: "收藏数高于点赞，说明大家是真的打算去，而不只是刷过。",
      },
      {
        en: "Posts that went live between 7 and 9 PM reached about 40% more people than lunchtime posts.",
        zh: "晚上 7–9 点发布的内容，触达比午间发布高约 40%。",
      },
      {
        en: "Next time, give the strongest creator a second post in week two to catch people who saved but haven't come yet.",
        zh: "下次可以让表现最好的达人在第二周再发一条，抓住收藏了但还没来的人。",
      },
    ],
  };
}

export const invites: CreatorInvite[] = [
  { id: "inv-1", campaignId: "cmp-hikari", merchant: merchants.hikari, title: { en: "Opening week tasting", zh: "开业周试吃" }, fee: 1100, platform: "xiaohongshu", dueDate: "2026-12-18", status: "pending" },
  { id: "inv-2", campaignId: "cmp-kumo", merchant: merchants.kumo, title: { en: "Winter dessert menu", zh: "冬季甜品菜单" }, fee: 800, platform: "instagram", dueDate: "2026-12-22", status: "pending" },
  { id: "inv-3", campaignId: "cmp-lune", merchant: merchants.lune, title: { en: "Festive nail set reel", zh: "节日美甲短视频" }, fee: 650, platform: "tiktok", dueDate: "2026-12-10", status: "accepted" },
];

export { creators };
