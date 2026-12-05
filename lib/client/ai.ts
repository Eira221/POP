"use client";

// Client side of the AI endpoints: the streaming creator match, and the two "fill the form" parsers.

import { useEffect, useRef, useState } from "react";
import type { CampaignBrief, CampaignFilters, CampaignObjective, Insight, Persona, Text } from "@/types";
import type { BriefKey } from "@/lib/demo/brief-parse";
import type { TaskDraft } from "@/lib/demo/task-agent";
import { API_BASE, api, authHeaders, tabId } from "./api";

export interface MatchState {
  phase: "idle" | "scan" | "ai" | "done" | "error";
  scanned: number;
  total: number;
  matched: number;
  /** Creators found so far, in the order the scan met them. */
  found: string[];
  /** Final order from the server, once done. */
  order: string[] | null;
  ai: Record<string, { fit?: number; reason?: string }>;
  source?: "ai" | "rules";
  ms?: number;
  /** Whether the server will run the model pass. */
  aiOn: boolean;
  /** Library words the model suggests adding (never applied on its own). */
  suggested?: string[];
}

const IDLE: MatchState = { phase: "idle", scanned: 0, total: 0, matched: 0, found: [], order: null, ai: {}, aiOn: false };

export interface MatchRequest {
  storeName?: string;
  objective?: string;
  goal?: string;
  keywords?: string[];
  personas?: { title: string; description: string }[];
  locale?: string;
}

/**
 * Runs the AI match whenever the filters change. The first run is paced so the progress is visible;
 * later runs (filter tweaks) go straight through. A newer run cancels the older one.
 */
export function useAiMatch(filters: CampaignFilters, req: MatchRequest): MatchState {
  // Until the first run reports, the list waits (rather than flashing the unranked rules list).
  const [state, setState] = useState<MatchState>({ ...IDLE, phase: "scan" });
  const completed = useRef(false);
  const reqRef = useRef(req);
  reqRef.current = req;
  const key = JSON.stringify(filters);

  useEffect(() => {
    const ctrl = new AbortController();
    // Only the first full run is paced; React's dev double-run of effects must not use it up.
    const pace = completed.current ? "quick" : "full";
    const delay = completed.current ? 250 : 0;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/ai/match`, {
          method: "POST",
          signal: ctrl.signal,
          headers: { ...authHeaders(), "x-client-id": tabId(), "content-type": "application/json" },
          body: JSON.stringify({ filters: JSON.parse(key), pace, ...reqRef.current }),
        });
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        let found: string[] = [];
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let nl: number;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!line) continue;
            const ev = JSON.parse(line);
            if (ev.type === "start") {
              found = [];
              setState((s) => ({ ...IDLE, phase: "scan", total: ev.total, aiOn: ev.ai, suggested: s.suggested }));
            } else if (ev.type === "keywords") {
              setState((s) => ({ ...s, suggested: ev.suggested }));
            } else if (ev.type === "progress") {
              if (ev.found?.length) found = [...found, ...ev.found];
              setState((s) => ({ ...s, phase: ev.phase, scanned: ev.scanned, total: ev.total, matched: ev.matched, found }));
            } else if (ev.type === "done") {
              completed.current = true;
              const ai: MatchState["ai"] = {};
              for (const it of ev.items) if (it.aiReason || it.aiFit != null) ai[it.creatorId] = { fit: it.aiFit, reason: it.aiReason };
              setState((s) => ({ ...s, phase: "done", order: ev.items.map((i: { creatorId: string }) => i.creatorId), ai, source: ev.source, ms: ev.ms, matched: ev.items.length }));
            } else if (ev.type === "error") throw new Error(ev.message);
          }
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") setState((s) => ({ ...s, phase: "error" }));
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [key]);

  return state;
}

export interface BriefParseResponse {
  patch: Partial<CampaignBrief>;
  filled: BriefKey[];
  title?: string;
  source: "ai" | "rules";
  aiFields: string[];
}

export const parseBriefRemote = (text: string) => api<BriefParseResponse>("/ai/brief-parse", { body: { text } });

export interface TaskParseResponse {
  patch: Partial<TaskDraft>;
  source: "ai" | "rules";
  ask?: string;
}

export const parseTaskRemote = (message: string, draft: TaskDraft, missing: string[], locale: string) =>
  api<TaskParseResponse>("/ai/task-draft", { body: { message, draft, missing, locale } });

export interface PersonasResponse {
  personas: Persona[];
  source: "ai" | "rules";
  /** Whether the server wrote them to the saved activity. */
  written: boolean;
}

/** brief → personas: confirmed insights + store category + objective → 2–3 traceable personas. */
export const generatePersonasRemote = (input: { insights: Insight[]; storeCategory: Text; objective: CampaignObjective; activityId?: string; overwrite?: boolean }) =>
  api<PersonasResponse>("/ai/personas", { body: input });

/** Writes personas the merchant confirmed back to the saved activity (no-op if it isn't saved yet). */
export const savePersonasRemote = (activityId: string, personas: Persona[]) =>
  api<{ written: boolean }>("/ai/personas", { body: { activityId, personas, overwrite: true } });
