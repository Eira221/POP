import { BookHeart, Camera, Music2, SquarePlay, type LucideProps } from "lucide-react";
import type { Platform } from "@/types";

const ICONS = {
  xiaohongshu: BookHeart,
  tiktok: Music2,
  instagram: Camera,
  youtube: SquarePlay,
} as const;

export function PlatformIcon({ platform, ...props }: { platform: Platform } & LucideProps) {
  const Icon = ICONS[platform];
  return <Icon aria-hidden {...props} />;
}
