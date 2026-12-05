// Shared domain types. Every API (mock or real) returns these shapes.

export type LocaleCode = "en" | "zh";

/** Text that comes from data (not UI copy), available in both languages. */
export type LocalizedText = Record<LocaleCode, string>;

export type Platform = "xiaohongshu" | "tiktok" | "instagram" | "youtube";

/** "other": anywhere else (other states, or outside Malaysia). */
export type City = "kuala-lumpur" | "penang" | "johor-bahru" | "other";

export type Category =
  | "dessert"
  | "cafe"
  | "restaurant"
  | "beauty"
  | "nails"
  | "hair"
  | "fashion"
  | "retail"
  | "fitness"
  | "lifestyle";

export type Gender = "female" | "male" | "all";

export type AudienceSegment = "students" | "professionals" | "families" | "tourists";

export type CampaignGoal = "opening" | "launch" | "festive" | "awareness";

export interface PriceRange {
  min: number;
  max: number;
  currency: "MYR";
}

export interface Creator {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  coverImages: string[];
  platforms: Platform[];
  city: City;
  categories: Category[];
  /** Absent when the source has no number (the keyword library has none). */
  followers?: number;
  /** 0–1, e.g. 0.064 = 6.4% */
  engagementRate?: number;
  priceRange?: PriceRange;
  bio: LocalizedText;
  /** Main audience of the creator, used for matching. */
  audience?: { gender: Gender; ageMin: number; ageMax: number };
  /** Homepage on their main platform. */
  url?: string;
  /** Fictional test account (not from the library). */
  test?: boolean;
}

export interface CreatorFilters {
  query?: string;
  cities?: City[];
  platforms?: Platform[];
  categories?: Category[];
  followersMin?: number;
  followersMax?: number;
  priceMax?: number;
  sort?: "relevance" | "followers" | "engagement" | "price";
}

/** What the merchant typed. */
export interface Brief {
  id: string;
  text: string;
  createdAt: string;
}

/** Which fields the AI extracted from the text, versus filled with defaults. */
export type BriefField = "location" | "category" | "platforms" | "budget" | "audience" | "goal";

/** Structured brief produced by the AI from the merchant's sentence. */
export interface ParsedBrief extends Brief {
  city: City;
  /** Neighbourhood or area as written by the user, e.g. "Bangsar". */
  area?: string;
  category: Category;
  platforms: Platform[];
  budget: number;
  audience: { gender: Gender; ageMin: number; ageMax: number; segment?: AudienceSegment };
  goal: CampaignGoal;
  /** Fields recognised directly in the text (others are AI-inferred defaults). */
  detected: BriefField[];
}

export type MatchReasonCode =
  | "same_city"
  | "nearby_area"
  | "category_fit"
  | "platform_fit"
  | "audience_fit"
  | "high_engagement"
  | "budget_fit"
  | "big_reach";

/**
 * A reason is a code plus parameters, so the UI can phrase it in any language.
 * A real API can also return ready-made text in `text`.
 */
export interface MatchReason {
  code: MatchReasonCode;
  params?: Record<string, string | number>;
  text?: LocalizedText;
}

export interface CreatorMatch {
  creator: Creator;
  /** 0–100 */
  score: number;
  reasons: MatchReason[];
}

export type PackageTier = "starter" | "balanced" | "spotlight";

export interface AudienceSlice {
  key: Platform;
  share: number; // 0–1
}

export interface Package {
  id: string;
  briefId: string;
  tier: PackageTier;
  creators: Creator[];
  totalPrice: number;
  estReach: number;
  audienceMix: AudienceSlice[];
  aiRationale: LocalizedText;
  recommended?: boolean;
}

export type DeliverableStatus =
  | "briefed"
  | "confirmed"
  | "in_review"
  | "scheduled"
  | "published"
  | "completed";

export interface Deliverable {
  id: string;
  campaignId: string;
  creatorId: string;
  platform: Platform;
  status: DeliverableStatus;
  previewImage?: string;
  postUrl?: string;
  dueDate: string;
  fee: number;
}

export type CampaignStage = "matching" | "briefing" | "creating" | "publishing" | "reporting" | "done";

export interface Merchant {
  name: string;
  category: Category;
  city: City;
  area: string;
  logo: string;
}

export interface Campaign {
  id: string;
  title: LocalizedText;
  merchant: Merchant;
  goal: CampaignGoal;
  stage: CampaignStage;
  status: "active" | "completed";
  tier: PackageTier;
  budget: number;
  startDate: string;
  endDate: string;
  creatorIds: string[];
  deliverables: Deliverable[];
  coverImage: string;
  /** Short story used for case studies (completed campaigns). */
  story?: {
    before: LocalizedText;
    after: LocalizedText;
    highlights: { label: LocalizedText; value: string }[];
  };
}

export interface MetricPoint {
  date: string;
  reach: number;
  engagement: number;
}

export interface CreatorMetric {
  creatorId: string;
  reach: number;
  engagement: number;
  saves: number;
  comments: number;
}

export interface Metrics {
  campaignId: string;
  totals: {
    reach: number;
    engagement: number;
    saves: number;
    comments: number;
    /** 0–1 */
    completionRate: number;
  };
  daily: MetricPoint[];
  byCreator: CreatorMetric[];
  byPlatform: { platform: Platform; reach: number }[];
  aiInsights: LocalizedText[];
}

export type InviteStatus = "pending" | "accepted" | "declined";

export interface CreatorInvite {
  id: string;
  campaignId: string;
  merchant: Merchant;
  title: LocalizedText;
  fee: number;
  platform: Platform;
  dueDate: string;
  status: InviteStatus;
}

// ───────────────────────── Merchant workbench demo ─────────────────────────
// Shapes used by the merchant demo (PRD v0.1 + layout draft v0.3).

/** Text that is either mock data in two languages or something the merchant typed. */
export type Text = LocalizedText | string;

/** Business district (商圈). */
export interface Area {
  id: string;
  name: string;
  /** Local Chinese name, e.g. 孟沙 for Bangsar. */
  zh?: string;
  city: City;
  /** Areas next door, suggested when a search comes back empty. */
  nearby: string[];
  /** Region of the keyword library this district belongs to, e.g. "kl". */
  region?: string;
}

/** Coarse content groups used by the workbench filter. */
export type ContentGroup = "food" | "cafe" | "beauty" | "lifestyle";

export type ContentFormat = "short_video" | "photo_post";

export type Language = "zh" | "en" | "ms";

export type TimeSlot = "weekday_lunch" | "weekday_evening" | "weekend";

export interface Work {
  id: string;
  date: string;
  plays: number;
  likes: number;
  image: string;
  url: string;
  caption: Text;
  platform: Platform;
}

/** The extra facts a merchant needs to pick a creator for a store visit. */
export interface CreatorProfile {
  creatorId: string;
  homeArea: string;
  /** Areas they can visit (到店范围). */
  reachAreas: string[];
  contentGroups: ContentGroup[];
  formats: ContentFormat[];
  languages: Language[];
  slots: TimeSlot[];
  /** Last 10 works on the main platform, newest first. Empty when we have no sample (real bloggers). */
  recentWorks: Work[];
  /** Play and engagement numbers: absent when the source data has none (never invented). */
  avgPlays?: number;
  medianPlays?: number;
  /** Likes+comments+shares / plays, 0–1 */
  engagement?: number;
  metricsUpdatedAt?: string;
  /** Platform fulfilment record, if any: completed / due. */
  fulfilment?: { done: number; due: number };
  /** Past store visits for the same content group in their home area. */
  visitsInArea: number;
  /** Visits traced back to their collaborations via codes, if any. */
  trackedVisits?: number;
  /** Price range, absent when unknown. */
  quote?: { min: number; max: number };
  history: { store: string; date: string; result: Text }[];
  social: { platform: Platform; url: string }[];
  /** Regions they film in (region ids, e.g. "kl", "penang"), from the keyword library. */
  regions: string[];
  /** Keywords by category (博主美食关键词库), e.g. { 菜品与菜系: ["咖啡"] }. */
  keywords: Partial<Record<KeywordCategory, string[]>>;
  /** [keyword, the source text it was read from]. */
  evidence: [string, string][];
  /** Data-quality notes from the library. */
  flags: { noSample?: boolean; nonFood?: boolean; fewSamples?: boolean; test?: boolean };
  note?: string;
  /** How many covers the library read for this blogger. */
  covers?: number;
}

export type KeywordCategory = "菜品与菜系" | "味道与口感" | "份量与价格" | "店面类型" | "店的环境" | "用餐场合" | "店的气质" | "地区";

export interface Store {
  id: string;
  name: Text;
  city: City;
  area: string;
  address: string;
  mapUrl: string;
  image: string;
}

export type CampaignObjective = "new_product" | "grand_opening" | "foot_traffic";

export type RewardType = "none" | "experience" | "fixed" | "creator_quote";

/** What the creator gets. Tasks use none / experience / fixed; campaigns may also ask creators to quote. */
export interface Reward {
  type: RewardType;
  /** Fixed amount per creator (MYR), or the top of the range for quote-type orders. */
  amount?: number;
  /** Bottom of the cash range (优化3). Quote-type orders: the creator quotes within [min, amount]. */
  min?: number;
  /** Short name of the exchange item, shown in labels, e.g. "双人套餐". */
  item?: string;
  /** Quantity and limits, e.g. "1 份，限周末，两人使用". */
  detail?: string;
}

/** Order status (one creator in one campaign or task). Shared by both sources. */
export type CollabStage =
  | "awaiting_reply" // 待回复
  | "quoted" // 已报价 (campaign only)
  | "negotiating" // 价格洽谈 (campaign only)
  | "awaiting_visit" // 待到店
  | "awaiting_draft" // 待交稿
  | "in_review" // 待审稿
  | "revising" // 待修改
  | "awaiting_publish" // 待发布
  | "awaiting_check" // 待验收
  | "done" // 已完成
  | "declined" // 已拒绝
  | "cancelled"; // 已取消

export interface CollabEvent {
  at: string;
  /** Message key under events, with params. */
  key: string;
  params?: Record<string, string | number>;
  /** Who did it (set by the server). "system" = a demo simulation from the merchant screen. */
  by?: "merchant" | "creator" | "system";
}

export interface Collaboration {
  id: string;
  activityId: string;
  creatorId: string;
  source: "invite" | "application";
  stage: CollabStage;
  /** ISO date of the current step's deadline. */
  due: string;
  updatedAt: string;
  fee: Reward;
  visitSlot?: string;
  /** Creator's quote, and the merchant's counter, for campaigns that ask for quotes. */
  quote?: number;
  counterQuote?: number;
  applicationId?: string;
  draftVersion: number;
  draftImage?: string;
  revisionNote?: string;
  postUrl?: string;
  cancelReason?: string;
  history: CollabEvent[];
}

export type ApplicationStatus = "pending" | "invited" | "accepted" | "rejected";

/** A creator's application to a public task. Tasks have fixed terms, so there is no quote. */
export interface Application {
  id: string;
  activityId: string;
  creatorId: string;
  note: Text;
  /** The visit time the creator picked. */
  slot: Text;
  status: ApplicationStatus;
  /** "Continue inviting": the visit time the merchant proposed. */
  invite?: { time: string };
  collabId?: string;
  /** Task version the creator accepted. */
  termsVersion: number;
  createdAt: string;
}

/** Highlights the AI pulled from the merchant's material (step 1). */
export interface Insight {
  id: string;
  group: "selling_point" | "scene" | "audience" | "angle";
  text: Text;
  source?: Text;
  unconfirmed?: boolean;
}

export interface Persona {
  id: string;
  title: Text;
  description: Text;
  keywords?: Text[];
  /** The confirmed insight this persona was derived from (brief → personas), so it can be traced. */
  evidence?: { insightId: string; group: Insight["group"]; text: Text; source?: Text };
  /** Who wrote it: the model, the rules fallback, or the merchant by hand. */
  source?: "ai" | "rules" | "manual";
}

export interface CampaignFilters {
  areas: string[];
  platforms: Platform[];
  formats: ContentFormat[];
  languages: Language[];
  slots: TimeSlot[];
  budgetMax?: number;
  medianMin?: number;
  fulfilmentMin?: number;
  /** Keywords from the library to match on. Empty → derived from the store and the step-1 brief. */
  keywords?: string[];
}

export interface CampaignBrief {
  storeName: string;
  area: string;
  address: string;
  experience: string;
  reward: Reward;
  deliverable: { platform: Platform; format: ContentFormat; count: number };
  visitFrom: string;
  visitTo: string;
  visitSlots: string;
  keyMessage: string;
  mustShoot: string;
  avoid: string;
  references: string;
  freedom: string;
  contact: string;
  privateFiles: string;
  draftDue: string;
  publishDue: string;
  publishWindow: string;
  usage: string;
}

export interface TaskInfo {
  area: string;
  publicAddress: string;
  experience: string;
  reward: Reward;
  slots: number;
  visitTimes: string;
  usageLimit: string;
  platform: Platform;
  format: ContentFormat;
  count: number;
  mustInclude: string;
  creatorConditions: string;
  applyDeadline: string;
  draftDue: string;
  publishDue: string;
  recruiting: boolean;
  version: number;
}

export interface Activity {
  id: string;
  kind: "campaign" | "task";
  title: Text;
  storeId: string;
  status: "active" | "draft" | "ended";
  objective?: CampaignObjective;
  startDate: string;
  endDate: string;
  createdAt: string;
  coverImage: string;
  /** Campaign only */
  brief?: CampaignBrief;
  insights?: Insight[];
  keywords?: Text[];
  personas?: Persona[];
  filters?: CampaignFilters;
  candidates?: string[];
  targetCount?: number;
  /** Step reached by a draft (1–4). */
  draftStep?: number;
  /** Task only */
  task?: TaskInfo;
}

/** A private message between the store and one creator. The thread is keyed by the creator. */
export interface Message {
  id: string;
  /** The store side of the thread (set by the server; the demo has one store). */
  storeId?: string;
  creatorId: string;
  from: "merchant" | "creator";
  text: string;
  /** ISO date-time. */
  at: string;
}

/** What a creator changed in their own profile (creator side, kept in the demo store). */
export interface CreatorProfileEdits {
  handles?: Partial<Record<Platform, string>>;
  categories?: Category[];
  reachAreas?: string[];
  slots?: TimeSlot[];
  quote?: { min: number; max: number };
}
