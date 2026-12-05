// "把话变成字段" (§6.1): the merchant's free text → the campaign brief form, or the task form.
// Hybrid: the existing rules run first (they are exact on labelled text and the demo samples), the
// model fills and corrects the rest, and everything is normalised and validated before it is returned.
// No key, a timeout or bad output → the rules' result alone, marked source: "rules".

import { cashFee } from "@/lib/domain/fee";
import { z } from "zod";
import type { CampaignBrief, ContentFormat, Platform } from "@/types";
import { BRIEF_REQUIRED, parseBriefText, type BriefKey } from "@/lib/demo/brief-parse";
import { parseTaskText, type TaskDraft } from "@/lib/demo/task-agent";
import { AiUnavailable, chatJSON } from "./qwen";
import { today } from "../http";

const PLATFORMS = ["xiaohongshu", "tiktok", "instagram", "youtube"] as const;
const FORMATS = ["short_video", "photo_post"] as const;

const str = z.preprocess((v) => (v == null ? undefined : typeof v === "number" ? String(v) : v), z.string().trim().max(600).optional());
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const pad = (n: number | string) => String(n).padStart(2, "0");
/** A month and day with no year: the next one on or after today. */
function nextDate(month: number, day: number) {
  if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31)) return undefined;
  const t = today();
  let y = Number(t.slice(0, 4));
  if (`${y}-${pad(month)}-${pad(day)}` < t) y += 1;
  return `${y}-${pad(month)}-${pad(day)}`;
}
/** Models do not always obey "YYYY-MM-DD"; accept 2026-12-20, 2026/12/20, 12月20日, 20 Dec, Dec 20. */
export function normaliseDate(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  let m = v.match(/(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = v.match(/(\d{1,2})\s*月\s*(\d{1,2})/);
  if (m) return nextDate(Number(m[1]), Number(m[2]));
  m = v.match(/(\d{1,2})\s+([a-z]{3})/i) ?? v.match(/([a-z]{3})[a-z]*\.?\s+(\d{1,2})/i);
  if (m) {
    const [d, mon] = /\d/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]];
    const i = MONTHS.indexOf(mon.slice(0, 3).toLowerCase());
    if (i >= 0) return nextDate(i + 1, Number(d));
  }
  return undefined;
}
const date = z.preprocess(normaliseDate, z.string().optional());
const platform = z.preprocess((v) => {
  if (typeof v !== "string") return undefined;
  const s = v.toLowerCase();
  return /xiaohongshu|小红书|xhs|rednote/.test(s) ? "xiaohongshu" : /tiktok|抖音/.test(s) ? "tiktok" : /instagram|\big\b|reels?/.test(s) ? "instagram" : /youtube|油管|shorts/.test(s) ? "youtube" : undefined;
}, z.enum(PLATFORMS).optional());
const format = z.preprocess((v) => (typeof v !== "string" ? undefined : /photo|图文|笔记|post/i.test(v) ? "photo_post" : /video|视频|reel/i.test(v) ? "short_video" : undefined), z.enum(FORMATS).optional());
const posInt = (max: number) => z.preprocess((v) => (v == null || v === "" ? undefined : Number(String(v).replace(/[^\d.]/g, ""))), z.number().int().min(1).max(max).optional());

const clean = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "" && v !== null)) as Partial<T>;

// ───────────── Campaign brief ─────────────

const BriefOut = z.object({
  title: str,
  experience: str,
  mustShoot: str,
  address: str,
  visitSlots: str,
  visitFrom: date,
  visitTo: date,
  draftDue: date,
  publishDue: date,
  keyMessage: str,
  avoid: str,
  contact: str,
  freedom: str,
  usage: str,
  publishWindow: str,
  platform,
  format,
  count: posInt(20),
  feeAmount: posInt(100000),
  feeMin: posInt(100000),
});

const BRIEF_SYSTEM = `You turn a merchant's campaign brief (Chinese, English or Malay, often informal, sometimes voice-typed) into JSON for a store-visit creator campaign in Malaysia.
The text may have labels ("体验内容：…") or none at all: a bare address, a bare time range, a bare date, a line starting with 不要. Work out what each piece is from its content (a street name or postcode is the address; "工作日 11:30–14:00" is visitSlots; "不要…" / "don't…" is avoid; a lone date with no hint is draftDue, a second one publishDue).
Return one JSON object with only these keys, omitting any key the text does not support. Never invent facts.
- title: short campaign name
- experience: what the creator gets to try in store
- mustShoot: shots or messages that must appear
- address: store address
- visitSlots: when creators may visit, as written (e.g. "工作日 11:30–14:00")
- visitFrom, visitTo, draftDue, publishDue: dates as YYYY-MM-DD. Today is {TODAY}; a date without a year is the next one on or after today.
- keyMessage: the main selling point
- avoid: words or claims to avoid
- contact: on-site contact person / phone
- freedom: what the creator may decide freely
- usage: how the store may reuse the content
- publishWindow: preferred posting time
- platform: one of xiaohongshu, tiktok, instagram, youtube
- format: short_video or photo_post
- count: number of posts per creator (integer)
- feeAmount: fixed fee per creator in RM (integer), only if a cash amount is stated; for a range, the highest
- feeMin: for a stated cash range per creator (e.g. "RM 300-500"), the lowest; omit otherwise
Write values in the language of the input. Output JSON only.`;

export interface BriefParseResult {
  patch: Partial<CampaignBrief>;
  filled: BriefKey[];
  title?: string;
  source: "ai" | "rules";
  /** Fields the model added beyond the rules, so the UI can say so. */
  aiFields: string[];
  confidence: number;
}

export async function parseBrief(text: string): Promise<BriefParseResult> {
  const rules = parseBriefText(text);
  const base = { patch: rules.patch, title: rules.title };
  const filledOf = (p: Partial<CampaignBrief>) => BRIEF_REQUIRED.filter((k) => (k === "deliverable" ? !!p.deliverable?.count : !!String(p[k] ?? "").trim()));
  try {
    const raw = await chatJSON(BRIEF_SYSTEM.replace("{TODAY}", today()), text.slice(0, 6000), { kind: "brief-parse" });
    const ai = BriefOut.safeParse(raw);
    if (!ai.success) throw new AiUnavailable("schema");
    const { platform: p, format: f, count, feeAmount, feeMin, title, ...fields } = ai.data;
    const fromAi: Partial<CampaignBrief> = clean(fields) as Partial<CampaignBrief>;
    if (p || f || count) fromAi.deliverable = { platform: (p ?? "tiktok") as Platform, format: (f ?? "short_video") as ContentFormat, count: count ?? 1 };
    if (feeAmount) fromAi.reward = cashFee(feeMin && feeMin < feeAmount ? feeMin : feeAmount, feeAmount);
    // Labelled lines the rules read are exact and win; on free text the model beats the rules' guesses,
    // and the rules still fill whatever the model left out.
    const exact = Object.fromEntries(rules.labelled.map((k) => [k, rules.patch[k]])) as Partial<CampaignBrief>;
    const patch = { ...rules.patch, ...fromAi, ...exact };
    const aiFields = Object.keys(fromAi).filter((k) => !rules.labelled.includes(k as keyof CampaignBrief));
    return { patch, filled: filledOf(patch), title: rules.title ?? title, source: "ai", aiFields, confidence: 0.9 };
  } catch (e) {
    if (!(e instanceof AiUnavailable)) console.error("[ai] brief-parse", e);
    return { ...base, filled: rules.filled, source: "rules", aiFields: [], confidence: rules.filled.length ? 1 : 0 };
  }
}

// ───────────── Task (发布任务 agent) ─────────────

const TaskOut = z.object({
  title: str,
  experience: str,
  rewardType: z.preprocess((v) => (typeof v === "string" ? v.toLowerCase() : v), z.enum(["none", "experience", "fixed"]).optional()),
  rewardItem: str,
  rewardDetail: str,
  amount: posInt(100000),
  visitTimes: str,
  slots: posInt(50),
  usageLimit: str,
  platform,
  format,
  count: posInt(10),
  mustInclude: str,
  creatorConditions: str,
  applyDeadline: date,
  draftDue: date,
  publishDue: date,
  ask: str,
});

const TASK_SYSTEM = `You help a café or restaurant owner in Malaysia post a public task that local creators apply to (a store visit in exchange for a reward).
You get the form as filled so far and the owner's new message. Return one JSON object with only the fields this message states or clearly corrects; omit everything else. Never invent facts.
Fields:
- title: short task name (e.g. "周末双人试吃", "Weekend tasting for two")
- experience: what the creator does or tries in store
- rewardType: "fixed" (cash), "experience" (free item / set), or "none" (no reward stated as none)
- rewardItem: the free item, short (e.g. "双人早午餐套餐"); rewardDetail: quantity and limits (e.g. "1 份，限周末，两人使用")
- amount: cash per creator in RM (integer), only for fixed
- visitTimes: when creators may visit (e.g. "周末 11:00–16:00")
- slots: how many creators (integer)
- usageLimit: limits on using the reward
- platform: xiaohongshu, tiktok, instagram or youtube; format: short_video or photo_post; count: posts per creator
- mustInclude: shots that must appear
- creatorConditions: requirements on the creator (followers, area, language)
- applyDeadline, draftDue, publishDue: YYYY-MM-DD. Today is {TODAY}; a date without a year is the next one on or after today.
- ask: one short, friendly follow-up question in {LANG} about the most important thing still missing ({MISSING}); omit if nothing is missing.
Write text values in the language of the owner's message. Output JSON only.`;

export interface TaskParseResult {
  patch: Partial<TaskDraft>;
  source: "ai" | "rules";
  ask?: string;
}

export async function parseTask(message: string, draft: Partial<TaskDraft>, missing: string[], locale: string): Promise<TaskParseResult> {
  const rules = parseTaskText(message);
  try {
    const sys = TASK_SYSTEM.replace("{TODAY}", today())
      .replace("{LANG}", locale === "zh" ? "Simplified Chinese" : locale === "ms" ? "Malay" : "English")
      .replace("{MISSING}", missing.join(", ") || "nothing");
    const user = `Form so far: ${JSON.stringify(clean(draft as Record<string, unknown>))}\nNew message: ${message.slice(0, 3000)}`;
    const raw = await chatJSON(sys, user, { kind: "task-draft" });
    const ai = TaskOut.safeParse(raw);
    if (!ai.success) throw new AiUnavailable("schema");
    const { ask, amount, slots, count, ...rest } = ai.data;
    const fromAi: Partial<TaskDraft> = clean({ ...rest, amount: amount ? String(amount) : undefined, slots: slots ? String(slots) : undefined, count: count ? String(count) : undefined }) as Partial<TaskDraft>;
    if (fromAi.rewardType === "none") fromAi.noneAck = true;
    // The model reads free text better; the rules only fill what it left out.
    return { patch: { ...rules, ...fromAi }, source: "ai", ask };
  } catch (e) {
    if (!(e instanceof AiUnavailable)) console.error("[ai] task-draft", e);
    return { patch: rules, source: "rules" };
  }
}
