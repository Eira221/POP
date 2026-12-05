// Request plumbing shared by every /api/v1 route: errors, the signed-in actor, "today", idempotency.

import { NextResponse } from "next/server";
import { read, type UserRow } from "./db";
import { verifyToken } from "./auth";
import { TODAY as DEMO_TODAY } from "@/lib/mock/merchant";

export const DEMO_MODE = process.env.POP_DEMO_MODE !== "false";

/**
 * The business "today", in Kuala Lumpur. Demo mode pins it (POP_DEMO_DATE, default the seed date)
 * so that the seeded deadlines read the same on every run, as §11 asks.
 */
export function today() {
  if (DEMO_MODE) return process.env.POP_DEMO_DATE || DEMO_TODAY;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
    public details?: unknown,
  ) {
    super(message ?? code);
  }
}

export interface Actor {
  user: UserRow;
  role: "merchant" | "creator";
  storeId?: string;
  creatorId?: string;
}

function tokenOf(req: Request) {
  const h = req.headers.get("authorization");
  if (h?.startsWith("Bearer ")) return h.slice(7);
  // EventSource cannot send headers, so the stream takes the token as a query parameter.
  return new URL(req.url).searchParams.get("token");
}

export function actorOf(req: Request): Actor | null {
  const token = tokenOf(req);
  if (!token) return null;
  const db = read();
  const claims = verifyToken(token, process.env.POP_AUTH_SECRET || db.secret);
  if (!claims) return null;
  const user = db.users.find((u) => u.id === claims.sub);
  if (!user) return null;
  return { user, role: user.role, storeId: user.storeId, creatorId: user.creatorId };
}

export function requireActor(req: Request, role?: "merchant" | "creator"): Actor {
  const a = actorOf(req);
  if (!a) throw new ApiError(401, "UNAUTHENTICATED", "Sign in first");
  if (role && a.role !== role) throw new ApiError(403, "WRONG_ROLE", `Only a ${role} account can do this`);
  return a;
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ApiError(400, "BAD_JSON", "Body must be JSON");
  }
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response | unknown> | Response | unknown;

/** Wraps a route: JSON responses, error shapes from §5.1, and replay of Idempotency-Key requests. */
export function route<C = { params: Record<string, string> }>(fn: Handler<C>) {
  return async (req: Request, ctx: C) => {
    const key = req.method === "POST" ? req.headers.get("idempotency-key") : null;
    if (key) {
      const hit = read().idempotency[key];
      if (hit) return NextResponse.json(hit.body, { status: hit.status, headers: { "idempotent-replay": "true" } });
    }
    try {
      const out = await fn(req, ctx);
      if (out instanceof Response) return out;
      if (key) {
        const { mutate } = await import("./db");
        const actor = actorOf(req);
        mutate((db) => {
          db.idempotency[key] = { userId: actor?.user.id ?? "public", at: Date.now(), status: 200, body: out };
        });
      }
      return NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ code: e.code, message: e.message, details: e.details }, { status: e.status });
      console.error("[api]", e);
      return NextResponse.json({ code: "INTERNAL", message: "Something went wrong" }, { status: 500 });
    }
  };
}
