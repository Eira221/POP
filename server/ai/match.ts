// AI 匹配达人 (§6.2 v0.3, keyword library). Streamed so the page can show progress:
//  0. Keywords: the campaign runs on library words (the merchant's chips). When the model is on, it reads
//     the brief and may suggest up to 4 more words, chosen only from the library's vocabulary. The page shows
//     them as suggestions; they never change the match on their own.
//  1. Rules: every blogger in the library is checked against the hard filters (only facts the library has)
//     and scored on the shared keywords (IDF × category weight), see lib/domain/keywords.ts.
//  2. Model: the top 12 are read against the store's personas using the library's evidence text; each gets a
//     fit score and a one-line reason. The fit moves a creator by at most ±10 points.

import type { CampaignFilters } from "@/types";
import { campaignKeywords, matchForCampaign, areaName } from "@/lib/mock/merchant";
import { creators } from "@/lib/mock/creators";
import { VOCAB, isVocab, keywordsFromText, sortByWeight } from "@/lib/domain/keywords";
import { AiUnavailable, aiConfig, chatJSON } from "./qwen";

export interface MatchContext {
  filters: CampaignFilters;
  storeName?: string;
  objective?: string;
  goal?: string;
  /** Free-text keywords from step 1 (not library words). */
  keywords?: string[];
  personas?: { title: string; description: string }[];
  locale?: string;
  /** "full" paces the scan so the progress is visible; "quick" for filter tweaks. */
  pace?: "full" | "quick";
}

export type MatchEvent =
  | { type: "start"; total: number; ai: boolean }
  | { type: "keywords"; keywords: string[]; suggested: string[]; source: "ai" | "rules" }
  | { type: "progress"; phase: "scan" | "ai"; scanned: number; total: number; matched: number; found?: string[] }
  | { type: "done"; items: { creatorId: string; score: number; aiFit?: number; aiReason?: string }[]; source: "ai" | "rules"; ms: number };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const KEYWORD_SYSTEM = `You help a food store in Malaysia find creators through a fixed keyword library.
You get the store's campaign (goal, notes, personas), the keywords already chosen, and the library vocabulary.
Pick up to 4 MORE words that describe what this campaign wants creators to film. Use only exact words from the vocabulary.
Return JSON: {"keywords":["<word>", ...]}. Return an empty list if nothing fits.`;

const MATCH_SYSTEM = `You are matching local food and café creators in Malaysia to a store's campaign.
You get the campaign (store, goal, keywords, target personas) and candidate creators with facts from a keyword library:
their keywords by category and the evidence text each keyword was read from (cover descriptions). There are no follower or play numbers.
For each candidate return how well their content fits the personas and goal, judged only from the facts given.
Return JSON: {"items":[{"id":"<creator id>","fit":<0-100 integer>,"reason":"<one sentence, max 40 Chinese characters or 20 English words, in {LANG}, citing a concrete keyword or evidence>"}]}.
Include every candidate exactly once. Do not invent numbers.`;

/** Library words the model would add for this campaign. Rules fallback: words found in the free text. */
async function suggestKeywords(ctx: MatchContext, chosen: string[]): Promise<{ suggested: string[]; source: "ai" | "rules" }> {
  const text = [ctx.goal, ...(ctx.keywords ?? []), ...(ctx.personas ?? []).map((p) => `${p.title} ${p.description}`)].filter(Boolean).join("\n");
  const rules = keywordsFromText(text).filter((k) => !chosen.includes(k)).slice(0, 4);
  if (!aiConfig().enabled) return { suggested: rules, source: "rules" };
  try {
    const raw = await chatJSON(
      KEYWORD_SYSTEM,
      JSON.stringify({ store: ctx.storeName, objective: ctx.objective, notes: text, chosen, vocabulary: VOCAB.map((v) => `${v.category}:${v.keyword}`) }),
      { kind: "match_keywords", timeoutMs: 8000 },
    );
    const list = Array.isArray(raw.keywords) ? (raw.keywords as unknown[]) : [];
    // Accept "category:word" or "word"; anything outside the vocabulary is dropped.
    const words = list.map((w) => String(w).split(":").pop()!.trim()).filter((w) => isVocab(w) && !chosen.includes(w));
    return { suggested: sortByWeight(words).slice(0, 4), source: "ai" };
  } catch (e) {
    if (!(e instanceof AiUnavailable)) console.error("[ai] match keywords", e);
    return { suggested: rules, source: "rules" };
  }
}

export async function* runMatch(ctx: MatchContext): AsyncGenerator<MatchEvent> {
  const started = Date.now();
  const ai = aiConfig().enabled;
  const ranked = matchForCampaign(ctx.filters, [ctx.goal ?? "", ...(ctx.keywords ?? [])]);
  const hit = new Map(ranked.map((r) => [r.creator.id, r]));
  const total = creators.length;
  yield { type: "start", total, ai };
  const chosen = campaignKeywords(ctx.filters, [ctx.goal ?? "", ...(ctx.keywords ?? [])]);
  // Suggestions once per campaign (the paced first run); filter tweaks keep the ones already shown.
  if (ctx.pace !== "quick") yield { type: "keywords", keywords: chosen, ...(await suggestKeywords(ctx, chosen)) };

  // Pass 1: scan the pool in small batches.
  const batch = 4;
  const pause = ctx.pace === "quick" ? 0 : Math.max(20, Math.round(1400 / Math.ceil(total / batch)));
  let matched = 0;
  for (let i = 0; i < total; i += batch) {
    const slice = creators.slice(i, i + batch);
    const found = slice.filter((c) => hit.has(c.id)).map((c) => c.id);
    matched += found.length;
    yield { type: "progress", phase: "scan", scanned: Math.min(total, i + batch), total, matched, found };
    if (pause) await sleep(pause);
  }

  // Pass 2: the model reads the top of the list.
  let items = ranked.map((r) => ({ creatorId: r.creator.id, score: Math.round(r.score * 10) / 10 })) as { creatorId: string; score: number; aiFit?: number; aiReason?: string }[];
  let source: "ai" | "rules" = "rules";
  if (ai && ranked.length) {
    yield { type: "progress", phase: "ai", scanned: total, total, matched };
    const top = ranked.slice(0, 12);
    const locale = ctx.locale ?? "zh";
    const facts = top.map(({ creator: c, profile: p, hits }) => ({
      id: c.id,
      name: c.name,
      platform: c.platforms,
      regions: p.regions.map((r) => areaName(r, "zh")),
      sharedKeywords: hits.map((h) => h.keyword),
      keywords: p.keywords,
      // A few evidence lines, shared keywords first, so the prompt stays small.
      evidence: [...p.evidence.filter(([k]) => hits.some((h) => h.keyword === k)), ...p.evidence.filter(([k]) => !hits.some((h) => h.keyword === k))]
        .slice(0, 6)
        .map(([k, e]) => `${k}: ${e}`),
      note: p.note,
      fewSamples: p.flags.fewSamples || undefined,
      testAccount: p.flags.test || undefined,
    }));
    const campaign = { store: ctx.storeName, objective: ctx.objective, goal: ctx.goal, notes: ctx.keywords, libraryKeywords: chosen, personas: ctx.personas, regions: ctx.filters.areas.map((a) => areaName(a, "zh")) };
    try {
      const raw = await chatJSON(MATCH_SYSTEM.replace("{LANG}", locale === "zh" ? "Simplified Chinese" : locale === "ms" ? "Malay" : "English"), JSON.stringify({ campaign, candidates: facts }), {
        kind: "match",
        timeoutMs: 15000,
      });
      const list = Array.isArray(raw.items) ? (raw.items as { id?: unknown; fit?: unknown; reason?: unknown }[]) : [];
      const byId = new Map(list.filter((x) => typeof x.id === "string").map((x) => [x.id as string, x]));
      if (!byId.size) throw new AiUnavailable("empty");
      items = items.map((it) => {
        const r = byId.get(it.creatorId);
        const fit = Number(r?.fit);
        if (!r || !Number.isFinite(fit)) return it;
        const f = Math.max(0, Math.min(100, Math.round(fit)));
        return { ...it, aiFit: f, aiReason: typeof r.reason === "string" ? r.reason.slice(0, 120) : undefined, score: Math.round((it.score + Math.max(-10, Math.min(10, (f - 60) / 4))) * 10) / 10 };
      });
      items.sort((a, b) => b.score - a.score);
      source = "ai";
    } catch (e) {
      if (!(e instanceof AiUnavailable)) console.error("[ai] match", e);
    }
  }
  yield { type: "done", items, source, ms: Date.now() - started };
}
