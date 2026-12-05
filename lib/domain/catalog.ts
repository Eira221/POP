// Read-only creator catalog helpers that both the server and the client use.

import type { CreatorProfile, CreatorProfileEdits } from "@/types";
import { creators } from "@/lib/mock/creators";

export const creatorIdByHandle = (handle?: string) => creators.find((c) => c.handle === (handle ?? "mia.tandian"))?.id ?? creators[0].id;

/** The profile with the creator's own edits applied. */
export function withEdits(profile: CreatorProfile, edits?: CreatorProfileEdits): CreatorProfile {
  if (!edits) return profile;
  return {
    ...profile,
    reachAreas: edits.reachAreas ?? profile.reachAreas,
    slots: edits.slots ?? profile.slots,
    quote: edits.quote ?? profile.quote,
  };
}
