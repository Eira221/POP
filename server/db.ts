// Demo persistence: one JSON file (.data/pop-db.json), loaded once per server process and written
// after every mutation (temp file + rename, so a crash never leaves half a file).
// Node runs each request's synchronous mutation to completion before the next one starts, so a
// mutation is atomic without locks. The constraints a real database would enforce (one order per
// creator per activity, one application per creator per task, spots left) are checked in services.ts.
// To move to PostgreSQL, replace this file; services.ts only uses `read()` and `mutate()`.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { Activity, Application, Collaboration, CreatorProfileEdits, Message, Store } from "@/types";
import { seedActivities, seedApplications, seedCollabs, seedMessages, stores as seedStores } from "@/lib/mock/merchant";
import { creatorIdByHandle } from "@/lib/domain/catalog";
import { hashPassword } from "./auth";

export type Role = "merchant" | "creator";

export interface UserRow {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
  name: string;
  locale: string;
  storeId?: string;
  creatorId?: string;
  /** For the creator app, which finds its creator by handle. */
  creatorHandle?: string;
  createdAt: string;
}

export interface CollabRow extends Collaboration {
  /** Concurrency token: +1 on every write. */
  rowVersion: number;
}

export interface MessageRow extends Message {
  storeId: string;
}

export interface ReadRow {
  storeId: string;
  creatorId: string;
  side: Role;
  at: string;
}

export interface AiRun {
  at: string;
  kind: string;
  source: "ai" | "rules";
  ms: number;
  model?: string;
  error?: string;
  inputHash: string;
}

export interface DB {
  schema: 5;
  secret: string;
  users: UserRow[];
  stores: Store[];
  activities: Activity[];
  collabs: CollabRow[];
  applications: Application[];
  messages: MessageRow[];
  reads: ReadRow[];
  profileEdits: Record<string, CreatorProfileEdits>;
  idempotency: Record<string, { userId: string; at: number; status: number; body: unknown }>;
  aiRuns: AiRun[];
}

export const DEMO_STORE_ID = seedStores[0].id;
export const SEED_PASSWORD = "pop12345";

const FILE = path.resolve(process.cwd(), process.env.POP_DB_FILE || ".data/pop-db.json");

export function seed(secret = crypto.randomBytes(32).toString("hex")): DB {
  const now = new Date().toISOString();
  return {
    schema: 5,
    secret,
    users: [
      // The two test accounts in TEST-ACCOUNTS.md. Keep them: the demo script and the login page use them.
      { id: "u-amy", email: "amy@sudutkopi.my", passwordHash: hashPassword(SEED_PASSWORD), role: "merchant", name: "Amy Tan", locale: "zh", storeId: DEMO_STORE_ID, createdAt: now },
      {
        id: "u-mia",
        email: "mia@creator.pop.my",
        passwordHash: hashPassword(SEED_PASSWORD),
        role: "creator",
        name: "Mia Teh",
        locale: "zh",
        creatorId: creatorIdByHandle("mia.tandian"),
        creatorHandle: "mia.tandian",
        createdAt: now,
      },
    ],
    stores: seedStores.map((s) => ({ ...s })),
    activities: seedActivities(),
    collabs: seedCollabs().map((c) => ({ ...c, rowVersion: 0 })),
    applications: seedApplications(),
    messages: seedMessages().map((m) => ({ ...m, storeId: DEMO_STORE_ID })),
    reads: [],
    profileEdits: {},
    idempotency: {},
    aiRuns: [],
  };
}

const g = globalThis as unknown as { __popDb?: DB };

function load(): DB {
  // Schema 3 (2026-12-05): creators come from the keyword library. Schema 4 (优化2): seed data in
  // English and personas with evidence. Older files are reseeded.
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, "utf8")) as DB;
    if (raw.schema === 5) return raw;
  } catch {
    /* no file yet, or unreadable: start from the seed */
  }
  const db = seed();
  persist(db);
  return db;
}

function persist(db: DB) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, FILE);
}

export function read(): DB {
  // A dev server that was running before an upgrade still holds the old data in memory: reload it.
  if (!g.__popDb || g.__popDb.schema !== 5) g.__popDb = load();
  return g.__popDb;
}

/**
 * Runs a synchronous change against the database and saves it. The function works on a copy,
 * so a thrown error leaves the stored state untouched (a rollback).
 */
export function mutate<T>(fn: (db: DB) => T): T {
  const draft = structuredClone(read());
  const out = fn(draft);
  // Keep the idempotency table to a day and the AI log short.
  const dayAgo = Date.now() - 864e5;
  for (const [k, v] of Object.entries(draft.idempotency)) if (v.at < dayAgo) delete draft.idempotency[k];
  if (draft.aiRuns.length > 300) draft.aiRuns = draft.aiRuns.slice(-300);
  g.__popDb = draft;
  persist(draft);
  return out;
}

/** Restores the seed data, keeping the signing secret and any accounts people registered. */
export function resetToSeed() {
  return mutate((db) => {
    const fresh = seed(db.secret);
    const extraUsers = db.users.filter((u) => !fresh.users.some((f) => f.id === u.id));
    Object.assign(db, fresh, { users: [...fresh.users, ...extraUsers], aiRuns: db.aiRuns });
  });
}
