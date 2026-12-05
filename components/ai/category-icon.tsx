import {
  CakeSlice,
  Coffee,
  Dumbbell,
  Hand,
  Leaf,
  Scissors,
  Shirt,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  type LucideProps,
} from "lucide-react";
import type { Category } from "@/types";

const ICONS = {
  dessert: CakeSlice,
  cafe: Coffee,
  restaurant: UtensilsCrossed,
  beauty: Sparkles,
  nails: Hand,
  hair: Scissors,
  fashion: Shirt,
  retail: ShoppingBag,
  fitness: Dumbbell,
  lifestyle: Leaf,
} as const;

export function CategoryIcon({ category, ...props }: { category: Category } & LucideProps) {
  const Icon = ICONS[category];
  return <Icon aria-hidden {...props} />;
}
