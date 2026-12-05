// The "和 Agent 聊一聊" demo: plain text rules that pull task fields out of what the
// merchant typed (layout draft §4.2). A real build would call a model; the shapes stay the same.

import type { ContentFormat, Platform, RewardType, TaskInfo } from "@/types";
import { TODAY, addDays, currentStore } from "@/lib/mock/merchant";

export interface TaskDraft {
  title: string;
  area: string;
  publicAddress: string;
  cover: string;
  experience: string;
  rewardType: Exclude<RewardType, "creator_quote">;
  rewardItem: string;
  rewardDetail: string;
  amount: string;
  noneAck: boolean;
  visitTimes: string;
  slots: string;
  usageLimit: string;
  platform: Platform;
  format: ContentFormat;
  count: string;
  mustInclude: string;
  creatorConditions: string;
  applyDeadline: string;
  draftDue: string;
  publishDue: string;
}

export const COVERS = ["1484723091739-30a097e8f929", "1504674900247-0877df9cc836", "1511920170033-f8396924c348", "1565299624946-b28f40a0ae38"];

export function emptyTaskDraft(): TaskDraft {
  return {
    title: "",
    area: currentStore.area,
    publicAddress: "Jalan Telawi 3, Bangsar Baru",
    cover: COVERS[0],
    experience: "",
    rewardType: "experience",
    rewardItem: "",
    rewardDetail: "",
    amount: "",
    noneAck: false,
    visitTimes: "",
    slots: "",
    usageLimit: "",
    platform: "tiktok",
    format: "short_video",
    count: "1",
    mustInclude: "",
    creatorConditions: "",
    applyDeadline: "",
    draftDue: "",
    publishDue: "",
  };
}

export function draftFromTask(title: string, task: TaskInfo, cover: string): TaskDraft {
  const id = COVERS.find((c) => cover.includes(c)) ?? COVERS[0];
  return {
    title,
    area: task.area,
    publicAddress: task.publicAddress,
    cover: id,
    experience: task.experience,
    rewardType: task.reward.type === "creator_quote" ? "fixed" : task.reward.type,
    rewardItem: task.reward.item ?? "",
    rewardDetail: task.reward.detail ?? "",
    amount: task.reward.amount ? String(task.reward.amount) : "",
    noneAck: task.reward.type === "none",
    visitTimes: task.visitTimes,
    slots: String(task.slots || ""),
    usageLimit: task.usageLimit,
    platform: task.platform,
    format: task.format,
    count: String(task.count || ""),
    mustInclude: task.mustInclude,
    creatorConditions: task.creatorConditions,
    applyDeadline: task.applyDeadline,
    draftDue: task.draftDue,
    publishDue: task.publishDue,
  };
}

export function taskFromDraft(d: TaskDraft, recruiting: boolean, version = 1): TaskInfo {
  return {
    area: d.area,
    publicAddress: d.publicAddress,
    experience: d.experience,
    reward:
      d.rewardType === "fixed"
        ? { type: "fixed", amount: Number(d.amount) || undefined }
        : d.rewardType === "experience"
          ? { type: "experience", item: d.rewardItem || undefined, detail: d.rewardDetail || undefined }
          : { type: "none" },
    slots: Number(d.slots) || 0,
    visitTimes: d.visitTimes,
    usageLimit: d.usageLimit,
    platform: d.platform,
    format: d.format,
    count: Number(d.count) || 0,
    mustInclude: d.mustInclude,
    creatorConditions: d.creatorConditions,
    applyDeadline: d.applyDeadline,
    draftDue: d.draftDue,
    publishDue: d.publishDue,
    recruiting,
    version,
  };
}

/** Required items, in the order the agent asks for them. */
export const REQUIRED = ["title", "experience", "reward", "visitTimes", "slots", "deliverable", "applyDeadline", "draftDue", "publishDue"] as const;
export type RequiredKey = (typeof REQUIRED)[number];

export function missingOf(d: TaskDraft): RequiredKey[] {
  return REQUIRED.filter((k) => {
    switch (k) {
      case "reward":
        return d.rewardType === "fixed" ? !Number(d.amount) : d.rewardType === "experience" ? !d.rewardItem.trim() : !d.noneAck;
      case "deliverable":
        return !Number(d.count);
      case "slots":
        return !Number(d.slots);
      default:
        return !String(d[k]).trim();
    }
  });
}

/** Field errors shown next to inputs. Message keys live under taskForm.errors. */
export function validateDraft(d: TaskDraft): Partial<Record<keyof TaskDraft, string>> {
  const e: Partial<Record<keyof TaskDraft, string>> = {};
  if (d.title.trim().length < 2) e.title = "title";
  if (!d.experience.trim()) e.experience = "required";
  if (d.rewardType === "fixed" && !Number(d.amount)) e.amount = "amount";
  if (d.rewardType === "experience" && !d.rewardItem.trim()) e.rewardItem = "required";
  if (d.rewardType === "none" && !d.noneAck) e.noneAck = "noneAck";
  if (!d.visitTimes.trim()) e.visitTimes = "required";
  const slots = Number(d.slots);
  if (!Number.isInteger(slots) || slots < 1 || slots > 50) e.slots = "slots";
  const count = Number(d.count);
  if (!Number.isInteger(count) || count < 1 || count > 10) e.count = "count";
  if (!d.applyDeadline) e.applyDeadline = "required";
  else if (d.applyDeadline < TODAY) e.applyDeadline = "past";
  if (!d.draftDue) e.draftDue = "required";
  else if (d.applyDeadline && d.draftDue < d.applyDeadline) e.draftDue = "draftBeforeApply";
  if (!d.publishDue) e.publishDue = "required";
  else if (d.draftDue && d.publishDue < d.draftDue) e.publishDue = "publishBeforeDraft";
  return e;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function isoDate(month: number, day: number) {
  // Dates without a year are read as the next one on or after today.
  let year = Number(TODAY.slice(0, 4));
  const pad = (n: number) => String(n).padStart(2, "0");
  if (`${year}-${pad(month)}-${pad(day)}` < TODAY) year += 1;
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Pull what we can out of one message. Returns only the fields it found. */
export function parseTaskText(text: string): Partial<TaskDraft> {
  const out: Partial<TaskDraft> = {};
  const s = text.replace(/\s+/g, " ");

  // Title
  if (/试吃/.test(s)) out.title = `${/周末/.test(s) ? "周末" : /工作日/.test(s) ? "工作日" : ""}${/双人/.test(s) ? "双人" : ""}试吃`;
  else if (/拉花/.test(s)) out.title = "拉花课体验";
  else if (/打卡/.test(s)) out.title = `${/午餐/.test(s) ? "午餐" : ""}打卡`;
  const en = s.match(/(weekend tasting for two|tasting for two|latte[- ]art class|lunch check-in)/i);
  if (en) out.title = en[1].charAt(0).toUpperCase() + en[1].slice(1).toLowerCase();

  // Reward
  const rm = s.match(/RM\s?(\d{2,5})/i);
  if (/(无报酬|不付费|没有报酬|no (?:fee|payment|reward))/i.test(s)) {
    out.rewardType = "none";
    out.noneAck = true;
  } else if (rm && !/套餐|set/i.test(s)) {
    out.rewardType = "fixed";
    out.amount = rm[1];
  }
  const itemZh = s.match(/(?:送|提供|免费)?\s*((?:双人|单人)?[一-龥]{0,4}套餐)/);
  const itemEn = s.match(/((?:brunch |lunch )?set for (?:two|one)|[a-z]+ set)\b/i);
  if (itemZh || itemEn) {
    out.rewardType = "experience";
    out.rewardItem = itemZh ? itemZh[1] : itemEn![1];
    const qty = s.match(/(\d+)\s*份/) ?? s.match(/(\d+)\s*sets?\b/i);
    const paren = s.match(/套餐[^（(]{0,8}[（(]([^）)]+)[）)]/);
    const limitEn = s.match(/set[^.]*?,\s*([^.]*only)/i);
    const qtyText = qty ? (itemZh ? `${qty[1]} 份` : `${qty[1]} set`) : "";
    // The limit often repeats the quantity ("1 set, weekends only"): drop it there so it isn't said twice.
    const limit = (paren ? paren[1].replace(/[,，]\s*/g, "，") : limitEn ? limitEn[1] : "").replace(new RegExp(`^${qtyText}\\s*[,，]\\s*`), "");
    out.rewardDetail = [qtyText, limit].filter(Boolean).join(itemZh ? "，" : ", ");
    if (/试吃/.test(s)) out.experience = `到店试吃：${out.rewardItem}`;
    if (/tasting/i.test(s)) out.experience = `In-store tasting: ${out.rewardItem}`;
  }

  // Spots
  const slots = s.match(/(\d{1,2})\s*(?:位|个|名)(?:达人)?/) ?? s.match(/(\d{1,2})\s*creators?/i);
  if (slots) out.slots = slots[1];

  // Visit times
  const vt =
    s.match(/((?:周末|工作日|周[一二三四五六日])\s*\d{1,2}[:：]\d{2}\s*[-–~至到]\s*\d{1,2}[:：]\d{2})/) ??
    s.match(/((?:weekends?|weekdays?)\s*\d{1,2}[:.]\d{2}\s*[-–]\s*\d{1,2}[:.]\d{2})/i);
  if (vt) out.visitTimes = vt[1].replace("：", ":").replace(/\s*[-~至到]\s*/, "–");
  if (/限周末|weekends only/i.test(s)) out.usageLimit = /限周末/.test(s) ? "限周六、周日使用" : "Weekends only";

  // Deliverable
  if (/tiktok|抖音/i.test(s)) out.platform = "tiktok";
  else if (/小红书|xhs|xiaohongshu|rednote/i.test(s)) out.platform = "xiaohongshu";
  else if (/youtube|油管/i.test(s)) out.platform = "youtube";
  else if (/\b(ig|instagram)\b/i.test(s)) out.platform = "instagram";
  if (/图文|笔记|photo post/i.test(s)) out.format = "photo_post";
  else if (/视频|video|reel/i.test(s)) out.format = "short_video";
  const count = s.match(/(\d+)\s*条/) ?? s.match(/deliver\s+(\d+)/i);
  if (count) out.count = count[1];
  const must = s.match(/(?:要拍到|必拍|需要拍|拍到)[:：]?\s*([^。.\n]+)/) ?? s.match(/(?:showing|must show)\s+([^.]+)/i);
  if (must) out.mustInclude = must[1].trim();

  // Dates: "12 月 8 日前报名", "报名截止 12 月 8 日", "出稿 12 月 15 日前", "apply by 8 Dec"
  const kinds: [keyof TaskDraft, RegExp][] = [
    ["applyDeadline", /报名|apply/i],
    ["draftDue", /出稿|交稿|draft/i],
    ["publishDue", /发布|publish/i],
  ];
  for (const m of s.matchAll(/(\d{1,2})\s*月\s*(\d{1,2})\s*日?/g)) {
    const around = s.slice(Math.max(0, (m.index ?? 0) - 6), (m.index ?? 0) + m[0].length + 6);
    const hit = kinds.find(([, re]) => re.test(around));
    if (hit) (out as Record<string, string>)[hit[0]] = isoDate(Number(m[1]), Number(m[2]));
  }
  for (const m of s.matchAll(/(apply|draft|publish)\w*\s+by\s+(\d{1,2})\s+([a-z]{3})/gi)) {
    const month = MONTHS.indexOf(m[3].toLowerCase()) + 1;
    const key = /apply/i.test(m[1]) ? "applyDeadline" : /draft/i.test(m[1]) ? "draftDue" : "publishDue";
    if (month) out[key] = isoDate(month, Number(m[2]));
  }
  return out;
}

export const SAMPLES = {
  zh: [
    "这周末想请 3 位达人来店里拍双人试吃，送双人早午餐套餐 1 份（限周末到店，两人使用），周末 11:00–16:00 都可以来。交付 1 条 TikTok 短视频，要拍到摆盘特写和特调制作过程。12 月 8 日前报名。",
    "出稿 12 月 15 日前，发布 12 月 18 日前。",
  ],
  en: [
    "Looking for 3 creators to film a weekend tasting for two. Reward: brunch set for two, 1 set, weekends only. Visit weekends 11:00–16:00. Deliver 1 TikTok video showing plating close-ups and how the signature drinks are made. Apply by 8 Dec.",
    "Draft by 15 Dec, publish by 18 Dec.",
  ],
};

export const DEFAULT_DEADLINES = () => ({ applyDeadline: addDays(TODAY, 3), draftDue: addDays(TODAY, 10), publishDue: addDays(TODAY, 13) });
