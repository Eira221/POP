// brief → personas (优化2). Input: the merchant's confirmed insights (selling points / scenes / audience /
// angles), the store's category and the campaign objective. Output: 2–3 creator personas, each tied to
// one insight it was derived from, so the merchant can trace why it exists.
// Qwen first; no key, a timeout or bad output → rules built from the same insights, marked "rules".

import { z } from "zod";
import type { CampaignObjective, Insight, Persona, Text } from "@/types";
import { AiUnavailable, chatJSON } from "./qwen";

export interface PersonaInput {
  insights: Insight[];
  /** The store's category, e.g. { zh: "咖啡烘焙店", en: "Café & bakery" }. */
  storeCategory: Text;
  objective: CampaignObjective;
}

export interface PersonaResult {
  personas: Persona[];
  source: "ai" | "rules";
}

const zh = (t: Text) => (typeof t === "string" ? t : t.zh);
const en = (t: Text) => (typeof t === "string" ? t : t.en);

const OBJECTIVE: Record<CampaignObjective, { zh: string; en: string }> = {
  new_product: { zh: "新品推广", en: "a new product launch" },
  grand_opening: { zh: "新店开业", en: "a grand opening" },
  foot_traffic: { zh: "提升到店客流", en: "more foot traffic" },
};

const evidenceOf = (i: Insight): Persona["evidence"] => ({ insightId: i.id, group: i.group, text: i.text, source: i.source });

// ───────────── Rules ─────────────

/**
 * One persona per anchor insight. Audience insights anchor first (a persona is about who watches), then
 * angles, then selling points. Each persona borrows the first scene and angle for its description.
 */
export function rulesPersonas({ insights, storeCategory, objective }: PersonaInput): Persona[] {
  const by = (g: Insight["group"]) => insights.filter((i) => i.group === g);
  const anchors = [...by("audience"), ...by("angle"), ...by("selling_point"), ...by("scene")].slice(0, 3);
  const scene = by("scene")[0];
  const angle = by("angle")[0];
  const point = by("selling_point")[0];
  const goal = OBJECTIVE[objective] ?? OBJECTIVE.new_product;
  return anchors.map((a, k) => {
    const other = a.group === "angle" ? point : angle;
    const titleZh =
      a.group === "audience" ? `面向「${zh(a.text)}」的${zh(storeCategory)}达人` : a.group === "angle" ? `擅长「${zh(a.text)}」的探店达人` : `能讲清「${zh(a.text)}」的${zh(storeCategory)}达人`;
    const titleEn =
      a.group === "audience" ? `${en(storeCategory)} creator for ${lower(en(a.text))}` : a.group === "angle" ? `Creator who does "${en(a.text)}"` : `${en(storeCategory)} creator who can sell "${en(a.text)}"`;
    const descZh = [
      `粉丝与「${zh(a.text)}」相符，服务于${goal.zh}`,
      scene && scene.id !== a.id ? `能在「${zh(scene.text)}」的场景下拍摄` : "",
      other && other.id !== a.id ? `内容可以围绕「${zh(other.text)}」` : "",
    ]
      .filter(Boolean)
      .join("，");
    const descEn = [
      `Audience fits "${en(a.text)}", in service of ${goal.en}`,
      scene && scene.id !== a.id ? `can film in "${en(scene.text)}"` : "",
      other && other.id !== a.id ? `content can centre on "${en(other.text)}"` : "",
    ]
      .filter(Boolean)
      .join("; ");
    return {
      id: `p-${a.id}-${k}`,
      title: { zh: titleZh, en: titleEn },
      description: { zh: `${descZh}。`, en: `${descEn}.` },
      keywords: [a.text, ...(other && other.id !== a.id ? [other.text] : [])],
      evidence: evidenceOf(a),
      source: "rules",
    };
  });
}

function lower(s: string) {
  return s && /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
}

// ───────────── Model ─────────────

const bi = z.object({ zh: z.string().trim().min(1).max(80), en: z.string().trim().min(1).max(160) });
const Out = z.object({
  personas: z
    .array(
      z.object({
        title: bi,
        description: z.object({ zh: z.string().trim().min(1).max(160), en: z.string().trim().min(1).max(320) }),
        keywords: z.array(bi).max(4).optional(),
        evidenceId: z.string(),
      }),
    )
    .max(5),
});

const SYSTEM = `You plan creator (KOL) campaigns for local stores in Malaysia.
From the merchant's CONFIRMED insights, write 2 or 3 creator personas: the kind of creator the store should invite.
Rules:
- Each persona must be derived from exactly one insight and cite it as evidenceId (one of the given ids). Use a different insight for each persona; prefer audience insights.
- Use only facts in the insights, the store category and the objective. Never invent numbers, follower counts, prices, names or places.
- title: a short label (zh ≤ 16 characters, en ≤ 8 words). description: one sentence on what the creator films and who watches them (zh ≤ 60 characters, en ≤ 30 words).
- keywords: 1–3 short tags copied or shortened from the insights.
- Every text field is an object {"zh": Simplified Chinese, "en": English}.
Return JSON: {"personas":[{"title":{"zh":"","en":""},"description":{"zh":"","en":""},"keywords":[{"zh":"","en":""}],"evidenceId":"i1"}]}`;

export async function generatePersonas(input: PersonaInput): Promise<PersonaResult> {
  const insights = input.insights.filter((i) => !i.unconfirmed);
  const rules = rulesPersonas({ ...input, insights });
  try {
    const user = JSON.stringify({
      storeCategory: { zh: zh(input.storeCategory), en: en(input.storeCategory) },
      objective: OBJECTIVE[input.objective]?.en ?? input.objective,
      insights: insights.map((i) => ({ id: i.id, group: i.group, zh: zh(i.text), en: en(i.text), source: i.source ? en(i.source) : undefined })),
    });
    const raw = await chatJSON(SYSTEM, user, { kind: "personas", temperature: 0.4 });
    const parsed = Out.safeParse(raw);
    if (!parsed.success) throw new AiUnavailable("bad shape");
    const byId = new Map(insights.map((i) => [i.id, i]));
    const used = new Set<string>();
    const personas: Persona[] = [];
    for (const p of parsed.data.personas) {
      const ev = byId.get(p.evidenceId);
      // A persona the model can't tie to a confirmed insight is dropped: every persona must be traceable.
      if (!ev || used.has(ev.id)) continue;
      used.add(ev.id);
      personas.push({ id: `p-${ev.id}-${personas.length}`, title: p.title, description: p.description, keywords: p.keywords, evidence: evidenceOf(ev), source: "ai" });
      if (personas.length === 3) break;
    }
    // Fewer than two traceable personas: top up from the rules, on insights the model didn't use.
    for (const r of rules) {
      if (personas.length >= 2) break;
      if (r.evidence && !used.has(r.evidence.insightId)) personas.push(r);
    }
    if (!personas.length) throw new AiUnavailable("no traceable persona");
    return { personas, source: "ai" };
  } catch (e) {
    if (!(e instanceof AiUnavailable)) console.warn("[ai] personas:", e);
    return { personas: rules, source: "rules" };
  }
}
