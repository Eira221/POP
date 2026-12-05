// Cash fees (优化3): the merchant sets the lowest and highest they'll pay per creator. Equal numbers
// make a fixed fee; a real range becomes a quote-type order where the creator quotes once inside it.
import type { Reward } from "@/types";

/** Build the reward from the min / max inputs. Missing numbers stay missing so the form can flag them. */
export function cashFee(min: number | undefined, max: number | undefined): Reward {
  if (min && max && min < max) return { type: "creator_quote", min, amount: max };
  return { type: "fixed", min: min ?? max, amount: max ?? min };
}

/** The [min, max] a creator may quote, or null when the order has no range. */
export function feeRange(r: Reward): [number, number] | null {
  if (r.type !== "creator_quote" || !r.amount) return null;
  return [r.min ?? 0, r.amount];
}

/** The form's view of a cash reward: min and max, whatever the stored type. */
export function cashInputs(r: Reward): { min?: number; max?: number } {
  if (r.type === "fixed") return { min: r.min ?? r.amount, max: r.amount };
  if (r.type === "creator_quote") return { min: r.min, max: r.amount };
  return {};
}

export const isCash = (r: Reward) => r.type === "fixed" || r.type === "creator_quote";
