// "整理并自动填表": read a pasted or imported brief and fill the campaign brief form
// (layout draft §3, step 3). Label-based rules for the demo; a real build would use a model.

import { cashFee } from "@/lib/domain/fee";
import type { CampaignBrief, ContentFormat, Platform } from "@/types";
import { TODAY } from "@/lib/mock/merchant";

/** The seven items a brief needs before invites can go out. */
export const BRIEF_REQUIRED = ["experience", "mustShoot", "deliverable", "address", "visitSlots", "draftDue", "publishDue"] as const;
export type BriefKey = (typeof BRIEF_REQUIRED)[number];

export function briefMissing(b: CampaignBrief): BriefKey[] {
  return BRIEF_REQUIRED.filter((k) => (k === "deliverable" ? !b.deliverable.count : !String(b[k] ?? "").trim()));
}

/** Field problems for the form: missing items and date order. */
type BriefError = "required" | "publishBeforeDraft" | "draftBeforeVisit" | "visitOrder" | "feeOrder";

export function briefErrors(b: CampaignBrief): Partial<Record<BriefKey | "visitTo" | "reward", BriefError>> {
  const e: Partial<Record<BriefKey | "visitTo" | "reward", BriefError>> = {};
  for (const k of briefMissing(b)) e[k] = "required";
  if (b.visitFrom && b.visitTo && b.visitTo < b.visitFrom) e.visitTo = "visitOrder";
  if (!e.draftDue && b.visitFrom && b.draftDue < b.visitFrom) e.draftDue = "draftBeforeVisit";
  if (!e.publishDue && b.draftDue && b.publishDue < b.draftDue) e.publishDue = "publishBeforeDraft";
  // 优化3: cash fees are a min–max range.
  if (b.reward.type === "fixed" && b.reward.min != null && b.reward.amount != null && b.reward.min > b.reward.amount) e.reward = "feeOrder";
  return e;
}

const LABELS: Record<string, RegExp> = {
  experience: /^(体验内容|体验|Experience)\s*[:：]/i,
  mustShoot: /^(必拍画面|必拍|Must[- ]shoot|Must show)\s*[:：]/i,
  deliverable: /^(交付件|交付|Deliverables?)\s*[:：]/i,
  address: /^(到店地址|地址|Address)\s*[:：]/i,
  visitSlots: /^(到店时段|到店时间|Visit (?:times|slots))\s*[:：]/i,
  draftDue: /^(出稿截止|交稿截止|Draft due)\s*[:：]/i,
  publishDue: /^(发布截止|Publish (?:due|by))\s*[:：]/i,
  avoid: /^(禁用表达|不要|Avoid)\s*[:：]/i,
  keyMessage: /^(核心信息|主推信息|Key message)\s*[:：]/i,
  contact: /^(到店联系人|联系人|Contact)\s*[:：]/i,
};

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const pad = (n: number | string) => String(n).padStart(2, "0");

/** A month and day with no year: the next one on or after TODAY. */
function nextDate(month: number, day: number) {
  if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31)) return "";
  let y = Number(TODAY.slice(0, 4));
  if (`${y}-${pad(month)}-${pad(day)}` < TODAY) y += 1;
  return `${y}-${pad(month)}-${pad(day)}`;
}

// 2026-12-22, 2026/12/22, 2026年12月22日, 12月22日, 22/12, 22 Dec, Dec 22
const DATE_RE = /(\d{4})\s*[-–—/.年]\s*(\d{1,2})\s*[-–—/.月]\s*(\d{1,2})日?|(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?|\b(\d{1,2})\/(\d{1,2})\b(?!\/)|\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/gi;

function dateOf(m: RegExpExecArray | RegExpMatchArray): string {
  if (m[1]) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  if (m[4]) return nextDate(Number(m[4]), Number(m[5]));
  if (m[6]) return nextDate(Number(m[7]), Number(m[6])); // dd/mm (Malaysia)
  if (m[8]) return nextDate(MONTHS.indexOf(m[9].slice(0, 3).toLowerCase()) + 1, Number(m[8]));
  if (m[10]) return nextDate(MONTHS.indexOf(m[10].slice(0, 3).toLowerCase()) + 1, Number(m[11]));
  return "";
}

function toDate(v: string) {
  const m = new RegExp(DATE_RE.source, "i").exec(v);
  return m ? dateOf(m) : "";
}

function allDates(v: string) {
  return Array.from(v.matchAll(new RegExp(DATE_RE.source, "gi")), (m) => dateOf(m)).filter(Boolean);
}

const PLATFORM_RE = /小红书|xhs|xiaohongshu|rednote|tiktok|抖音|instagram|\big\b|reels?|youtube|油管|shorts/i;

function deliverable(v: string): { platform: Platform; format: ContentFormat; count: number } {
  const platform: Platform = /小红书|xhs|xiaohongshu|rednote/i.test(v) ? "xiaohongshu" : /instagram|\big\b|reels?/i.test(v) ? "instagram" : /youtube|油管|\byt\b|shorts/i.test(v) ? "youtube" : "tiktok";
  const format: ContentFormat = /图文|笔记|photo|carousel|\bpost\b/i.test(v) && !/视频|video|reel/i.test(v) ? "photo_post" : "short_video";
  const zhNum: Record<string, number> = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5 };
  const n = v.match(/(\d+|[一两二三四五])\s*(?:[A-Za-z]+\s+)?(条|篇|个|支|x|×|posts?|videos?|reels?)/i)?.[1];
  const count = n ? Number(zhNum[n] ?? n) : 1;
  return { platform, format, count: count > 0 && count <= 20 ? count : 1 };
}

// Unlabelled lines (优化2): what a line looks like it is about, checked in this order.
const ADDRESS_RE = /\b(jalan|jln|lorong|persiaran|lebuh|lebuhraya|taman|kampung|bandar|wisma|plaza|menara|mall)\b|\b\d{5}\b\s*[A-Za-z]|地址|门牌|号铺|\b(kuala lumpur|petaling jaya|selangor|penang|pulau pinang|johor|ipoh|melaka|bangsar|mont kiara)\b/i;
const TIME_RANGE_RE = /\d{1,2}\s*[:：.]\s*\d{2}\s*(?:am|pm)?\s*[-–—~至到]\s*\d{1,2}\s*[:：.]\s*\d{2}|\d{1,2}\s*(?:am|pm)\s*[-–—~至到]\s*\d{1,2}\s*(?:am|pm)/i;
const DAYS_RE = /工作日|周末|周[一二三四五六日天]|星期|平日|假日|weekdays?|weekends?|mon(day)?|tue|wed|thu|fri(day)?|sat(urday)?|sun(day)?|lunch|午[餐间市]|晚[餐市]|下午茶/i;
const AVOID_RE = /^(不要|别|禁止|避免|勿|不能|不可|请勿|切勿|don'?t|do not|avoid|never|no\s)/i;
const MUST_RE = /必拍|一定要拍|需要拍|要拍|拍到|特写|镜头|画面|前\s*\d+\s*秒|招牌|logo|门头|shots?|close-?up|must (show|shoot|include)|first \d+\s*s(ec)?/i;
const DELIV_RE = /视频|短视频|图文|笔记|video|reel|post|carousel|发布\s*\d|\d+\s*(条|篇|个|支)/i;
const EXPERIENCE_RE = /体验|试吃|试喝|品尝|招待|免费|套餐|双人|一份|一杯|赠送|for (two|2)|tasting|try|free|complimentary|set|meal|drink/i;
const CONTACT_RE = /(\+?60|0)1\d[-\s]?\d{3,4}[-\s]?\d{3,4}|联系人|店长|manager|whatsapp|wa\b/i;
const KEY_RE = /主打|卖点|主推|重点|核心|新品|上新|上市|launch|signature|highlight|key message/i;
const PUBLISH_CTX = /发布|上线|发帖|发出|publish|post (by|before|on)|go live|live by/i;
const DRAFT_CTX = /稿|初稿|交稿|出稿|draft|submit/i;
const VISIT_CTX = /到店|探店|拍摄|visit|shoot|film/i;
const FEE_RE = /(?:RM|MYR|马币|令吉)\s*(\d[\d,]*)|(\d[\d,]*)\s*(?:RM|MYR|马币|令吉|ringgit)/i;
/** A cash range, e.g. "RM 300–500", "RM300 to RM500", "300-500 马币". */
const FEE_RANGE_RE = /(?:RM|MYR)\s*(\d[\d,]*)\s*(?:-|–|—|~|～|到|至|to)\s*(?:RM|MYR)?\s*(\d[\d,]*)|(\d[\d,]*)\s*(?:-|–|—|~|～|到|至|to)\s*(\d[\d,]*)\s*(?:RM|MYR|马币|令吉|ringgit)/i;

export interface ParsedBrief {
  patch: Partial<CampaignBrief>;
  /** Required items the text filled. */
  filled: BriefKey[];
  title?: string;
  /** Fields read from labelled lines ("体验内容：…"): exact, so they win over the model. */
  labelled: (keyof CampaignBrief)[];
}

/**
 * Labelled lines ("体验内容：…", "Address: …") are read exactly. Any other line is classified by what it
 * contains: an address, a time range, a date (with 交稿 / 发布 / 到店 nearby), a 不要… line, a platform,
 * a shot list, an experience or a phone number. Whatever can't be read stays empty for the merchant.
 */
export function parseBriefText(text: string): ParsedBrief {
  const patch: Partial<CampaignBrief> = {};
  const filled = new Set<BriefKey>();
  let title: string | undefined;
  const loose: string[] = [];
  const labelledKeys = new Set<keyof CampaignBrief>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/^[-*•·\d]+[.)、]?\s+/, "");
    if (!line) continue;
    const head = line.match(/^【(.+)】$/) ?? line.match(/^#\s*(.+)$/);
    if (head && !title) {
      title = head[1].split(/[·|]/).pop()?.trim();
      continue;
    }
    let labelled = false;
    const before = Object.keys(patch).length;
    for (const [key, re] of Object.entries(LABELS)) {
      if (!re.test(line)) continue;
      labelled = true;
      const value = line.replace(re, "").trim();
      if (!value) break;
      if (key === "draftDue" || key === "publishDue") {
        const d = toDate(value);
        if (d) {
          patch[key] = d;
          filled.add(key);
        }
      } else if (key === "deliverable") {
        patch.deliverable = deliverable(value);
        filled.add("deliverable");
      } else {
        (patch as Record<string, string>)[key] = value;
        if ((BRIEF_REQUIRED as readonly string[]).includes(key)) filled.add(key as BriefKey);
      }
      break;
    }
    if (!labelled) loose.push(line);
    else if (Object.keys(patch).length > before) labelledKeys.add(Object.keys(patch).pop() as keyof CampaignBrief);
  }

  // Free text: a paragraph may hold several facts. Split into sentences, then into comma clauses (an
  // address sentence stays whole). A clause nothing claims joins the previous clause's text field.
  const sentences = loose.flatMap((l) => l.split(/[；;。!！?？]\s*|\.\s+(?=\S)/)).map((x) => x.trim()).filter(Boolean);
  const looseDates: string[] = [];
  const add = (key: "experience" | "mustShoot" | "avoid" | "keyMessage" | "contact", v: string) => {
    const cur = (patch[key] as string | undefined) ?? "";
    patch[key] = cur ? `${cur}${/[一-鿿]$/.test(cur) ? "，" : ", "}${v}` : v;
    if ((BRIEF_REQUIRED as readonly string[]).includes(key)) filled.add(key as BriefKey);
  };
  const free = (k: keyof CampaignBrief) => !(k in patch);

  for (const sentence of sentences) {
    const clauses = ADDRESS_RE.test(sentence) && !TIME_RANGE_RE.test(sentence) && !allDates(sentence).length ? [sentence] : sentence.split(/，\s*|(?<=\D),\s*(?=\D)/).map((x) => x.trim()).filter(Boolean);
    let last: "experience" | "mustShoot" | "avoid" | "keyMessage" | "contact" | null = null;
    for (const part of clauses) {
      const fee = part.match(FEE_RE);
      if (fee && !patch.reward) {
        const amount = Number((fee[1] ?? fee[2]).replace(/,/g, ""));
        const range = part.match(FEE_RANGE_RE);
        const [lo, hi] = range ? [Number((range[1] ?? range[3]).replace(/,/g, "")), Number((range[2] ?? range[4]).replace(/,/g, ""))] : [0, 0];
        if (range && lo > 0 && hi > lo) patch.reward = cashFee(lo, hi);
        else if (amount > 0) patch.reward = cashFee(amount, amount);
        if (/预算|budget|fee|报酬|酬劳|pay/i.test(part) || part.replace(FEE_RE, "").trim().length < 4) continue;
      }
      if (AVOID_RE.test(part) || (last === "avoid" && /^(也|还有|and|or)?\s*(不要|别|no|nor)/i.test(part))) {
        add("avoid", part);
        last = "avoid";
        continue;
      }
      const dates = allDates(part);
      if (dates.length) {
        if (PUBLISH_CTX.test(part) && free("publishDue")) {
          patch.publishDue = dates[dates.length - 1];
          filled.add("publishDue");
        } else if (DRAFT_CTX.test(part) && free("draftDue")) {
          patch.draftDue = dates[0];
          filled.add("draftDue");
        } else if (VISIT_CTX.test(part) && free("visitFrom")) {
          patch.visitFrom = dates[0];
          if (dates[1]) patch.visitTo = dates[1];
        } else looseDates.push(...dates);
        last = null;
        if (!TIME_RANGE_RE.test(part)) continue;
      }
      if (free("address") && ADDRESS_RE.test(part) && !TIME_RANGE_RE.test(part)) {
        patch.address = part.replace(/^(店铺|门店|店的)?(地址|address)\s*(在|是|:|：)?\s*/i, "");
        filled.add("address");
        last = null;
        continue;
      }
      if (TIME_RANGE_RE.test(part) || /\d\s*点\s*(到|至|-|–)\s*\d+\s*点/.test(part) || (DAYS_RE.test(part) && part.length <= 30 && !DELIV_RE.test(part) && !MUST_RE.test(part))) {
        if (free("visitSlots")) {
          patch.visitSlots = part.replace(/^(到店|来店|visit)\s*(时间|时段)?\s*(在|是|:|：)?\s*/i, "");
          filled.add("visitSlots");
        }
        last = null;
        continue;
      }
      if (CONTACT_RE.test(part) && free("contact")) {
        add("contact", part);
        last = "contact";
        continue;
      }
      if (PLATFORM_RE.test(part) || (DELIV_RE.test(part) && !MUST_RE.test(part))) {
        if (free("deliverable")) {
          patch.deliverable = deliverable(part);
          filled.add("deliverable");
        }
        last = null;
        if (!MUST_RE.test(part)) continue;
      }
      if (MUST_RE.test(part)) {
        add("mustShoot", part);
        last = "mustShoot";
        continue;
      }
      if (EXPERIENCE_RE.test(part) && (free("experience") || last === "experience")) {
        add("experience", part);
        last = "experience";
        continue;
      }
      if (KEY_RE.test(part) && free("keyMessage")) {
        add("keyMessage", part);
        last = "keyMessage";
        continue;
      }
      if (last && part.length <= 40) add(last, part);
    }
  }
  // Dates with no hint: the first is the draft deadline, the next the publish deadline.
  for (const d of looseDates) {
    if (free("draftDue")) {
      patch.draftDue = d;
      filled.add("draftDue");
    } else if (free("publishDue") && d >= (patch.draftDue ?? "")) {
      patch.publishDue = d;
      filled.add("publishDue");
    }
  }
  return { patch, filled: [...filled], title, labelled: [...labelledKeys] };
}

export const SAMPLE_BRIEF_EN = `# Sudut Kopi · Oat latte launch
Experience: Signature oat latte + one croissant, for two
Must shoot: Oat latte in the first 3 seconds; latte-art close-up, window seats, the shop sign
Deliverable: 1 TikTok video, 30–60 s, mark it as a collaboration
Address: 12, Jalan Telawi 3, Bangsar Baru, 59100 Kuala Lumpur
Visit times: Weekdays 11:30–14:00
Draft due: 2026-12-22
Avoid: Don't call it "the cheapest"; no comparisons with other brands`;
