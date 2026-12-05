// The session object the front end keeps (lib/demo/session.ts Session), built from a user row.

import type { DB, UserRow } from "./db";

export function sessionOf(db: DB, u: UserRow) {
  const store = u.storeId ? db.stores.find((s) => s.id === u.storeId) : undefined;
  const storeName = store ? (typeof store.name === "string" ? store.name : store.name.en) : undefined;
  return { role: u.role, name: u.name, email: u.email, storeName, creatorHandle: u.creatorHandle };
}
