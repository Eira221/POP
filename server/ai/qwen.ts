// The one gateway to the model (§6). Qwen through DashScope's OpenAI-compatible endpoint, JSON mode.
// Without DASHSCOPE_API_KEY every caller falls back to rules, so the demo always runs.

import crypto from "node:crypto";
import { mutate } from "../db";

export function aiConfig() {
  const key = process.env.DASHSCOPE_API_KEY?.trim();
  return {
    enabled: !!key,
    key,
    // Singapore (international) endpoint by default; mainland accounts use https://dashscope.aliyuncs.com/compatible-mode/v1
    baseUrl: (process.env.DASHSCOPE_BASE_URL || "https://dashscope-intl.aliyuncs.com/compatible-mode/v1").replace(/\/$/, ""),
    model: process.env.QWEN_MODEL || "qwen-plus",
    timeoutMs: Number(process.env.AI_TIMEOUT_MS) || 8000,
  };
}

export class AiUnavailable extends Error {}

/** Sends one chat request and returns the parsed JSON object. Throws AiUnavailable on any failure. */
export async function chatJSON(system: string, user: string, opts: { kind: string; timeoutMs?: number; temperature?: number } = { kind: "chat" }): Promise<Record<string, unknown>> {
  const cfg = aiConfig();
  if (!cfg.enabled) throw new AiUnavailable("no key");
  const started = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? cfg.timeoutMs);
  let error: string | undefined;
  try {
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${cfg.key}` },
      body: JSON.stringify({
        model: cfg.model,
        temperature: opts.temperature ?? 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) {
      error = `HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`;
      throw new AiUnavailable(error);
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content ?? "";
    const json = JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    if (!json || typeof json !== "object") throw new AiUnavailable("not an object");
    return json as Record<string, unknown>;
  } catch (e) {
    error ??= e instanceof Error ? (e.name === "AbortError" ? "timeout" : e.message) : String(e);
    throw e instanceof AiUnavailable ? e : new AiUnavailable(error);
  } finally {
    clearTimeout(timer);
    const ms = Date.now() - started;
    if (error) console.warn(`[ai] ${opts.kind} fell back to rules: ${error}`);
    mutate((db) => {
      db.aiRuns.push({ at: new Date().toISOString(), kind: opts.kind, source: error ? "rules" : "ai", ms, model: cfg.model, error, inputHash: crypto.createHash("sha256").update(user).digest("hex").slice(0, 16) });
    });
  }
}
