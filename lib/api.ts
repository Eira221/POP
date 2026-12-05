// Single entry point for all data access.
// Without NEXT_PUBLIC_API_BASE_URL every call reads lib/mock with a 400–1200 ms delay.
// With it set, the same functions call the real API, so pages never change.

import type {
  Campaign,
  CreatorFilters,
  CreatorInvite,
  CreatorMatch,
  Creator,
  Deliverable,
  Metrics,
  Package,
  ParsedBrief,
} from "@/types";
import { generatePackagesSync, matchCreatorsSync, parseBriefSync } from "./mock/ai";
import { buildMetrics, campaigns, creators, invites } from "./mock/campaigns";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "");

const wait = (min = 400, max = 1200) => new Promise((r) => setTimeout(r, min + Math.random() * (max - min)));

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  return res.json() as Promise<T>;
}

// In-memory store so the mock behaves like a backend during one session.
const store = {
  briefs: new Map<string, ParsedBrief>(),
  matches: new Map<string, CreatorMatch[]>(),
  deliverables: new Map<string, Deliverable>(campaigns.flatMap((c) => c.deliverables.map((d) => [d.id, d] as const))),
};

export async function parseBrief(text: string): Promise<ParsedBrief> {
  if (API_BASE) return request("/briefs/parse", { method: "POST", body: JSON.stringify({ text }) });
  await wait();
  const brief = parseBriefSync(text);
  store.briefs.set(brief.id, brief);
  return brief;
}

export async function matchCreators(brief: ParsedBrief): Promise<CreatorMatch[]> {
  if (API_BASE) return request(`/briefs/${brief.id}/matches`, { method: "POST", body: JSON.stringify(brief) });
  await wait();
  store.briefs.set(brief.id, brief);
  const matches = matchCreatorsSync(brief).slice(0, 12);
  store.matches.set(brief.id, matches);
  return matches;
}

export async function generatePackages(briefId: string): Promise<Package[]> {
  if (API_BASE) return request(`/briefs/${briefId}/packages`, { method: "POST" });
  await wait();
  let matches = store.matches.get(briefId);
  if (!matches) {
    // Page was reloaded: rebuild from the stored brief or a sensible default.
    const brief = store.briefs.get(briefId) ?? parseBriefSync("Dessert café in Bangsar, RM 3,000, Xiaohongshu", briefId);
    matches = matchCreatorsSync(brief);
  }
  return generatePackagesSync(briefId, matches);
}

export async function getCampaigns(): Promise<Campaign[]> {
  if (API_BASE) return request("/campaigns");
  await wait();
  return campaigns;
}

export async function getCampaign(id: string): Promise<Campaign | undefined> {
  if (API_BASE) return request(`/campaigns/${id}`);
  await wait();
  return campaigns.find((c) => c.id === id);
}

export async function getCampaignMetrics(id: string): Promise<Metrics | undefined> {
  if (API_BASE) return request(`/campaigns/${id}/metrics`);
  await wait();
  const c = campaigns.find((x) => x.id === id);
  return c ? buildMetrics(c) : undefined;
}

export async function getCreators(filters: CreatorFilters = {}): Promise<Creator[]> {
  if (API_BASE) {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v === undefined) return;
      qs.set(k, Array.isArray(v) ? v.join(",") : String(v));
    });
    return request(`/creators?${qs.toString()}`);
  }
  await wait();
  const q = filters.query?.trim().toLowerCase();
  const list = creators.filter((c) => {
    if (q && !`${c.name} ${c.handle}`.toLowerCase().includes(q)) return false;
    if (filters.cities?.length && !filters.cities.includes(c.city)) return false;
    if (filters.platforms?.length && !filters.platforms.some((p) => c.platforms.includes(p))) return false;
    if (filters.categories?.length && !filters.categories.some((cat) => c.categories.includes(cat))) return false;
    if (filters.followersMin !== undefined && (c.followers ?? 0) < filters.followersMin) return false;
    if (filters.followersMax !== undefined && (c.followers ?? 0) > filters.followersMax) return false;
    if (filters.priceMax !== undefined && (c.priceRange?.min ?? 0) > filters.priceMax) return false;
    return true;
  });
  switch (filters.sort) {
    case "followers":
      return [...list].sort((a, b) => (b.followers ?? 0) - (a.followers ?? 0));
    case "engagement":
      return [...list].sort((a, b) => (b.engagementRate ?? 0) - (a.engagementRate ?? 0));
    case "price":
      return [...list].sort((a, b) => (a.priceRange?.min ?? 0) - (b.priceRange?.min ?? 0));
    default:
      return list;
  }
}

export async function getCreatorInvites(): Promise<CreatorInvite[]> {
  if (API_BASE) return request("/creator/invites");
  await wait();
  return invites;
}

export async function submitDeliverableLink(id: string, url: string): Promise<Deliverable> {
  if (API_BASE) return request(`/deliverables/${id}/link`, { method: "POST", body: JSON.stringify({ url }) });
  await wait();
  if (!/^https?:\/\//i.test(url)) throw new Error("INVALID_URL");
  const current = store.deliverables.get(id);
  if (!current) throw new Error("NOT_FOUND");
  const updated: Deliverable = { ...current, postUrl: url, status: "published" };
  store.deliverables.set(id, updated);
  return updated;
}
