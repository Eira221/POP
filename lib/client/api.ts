"use client";

// Fetch wrapper for /api/v1: adds the tab's token, a per-tab client id (so the server can tag what
// this tab caused), and turns error bodies into ApiClientError { status, code }.

import { getSession } from "@/lib/demo/session";

export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "") + "/api/v1";

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

let clientId = "";
export function tabId() {
  if (!clientId) clientId = Math.random().toString(36).slice(2, 10);
  return clientId;
}

export function authHeaders(): Record<string, string> {
  const token = getSession()?.token;
  return token ? { authorization: `Bearer ${token}` } : {};
}

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: { ...authHeaders(), "x-client-id": tabId(), ...(init.body === undefined ? {} : { "content-type": "application/json" }) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
      cache: "no-store",
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiClientError(0, "NETWORK", "Cannot reach the server");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiClientError(res.status, data.code ?? "HTTP_" + res.status, data.message ?? res.statusText, data.details);
  return data as T;
}

/** A short id for a new row, so the optimistic copy and the server's row share it. */
export const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
