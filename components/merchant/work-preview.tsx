"use client";

import { ExternalLink, Heart, Play } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PlatformIcon } from "@/components/ai/platform-icon";
import { formatDate, useText } from "@/lib/demo/text";
import { formatCompact } from "@/lib/utils";
import type { Creator, Work } from "@/types";

/** A single representative work, opened from a creator card or the drawer. */
export function WorkPreview({ creator, work, onClose }: { creator: Creator; work: Work | null; onClose: () => void }) {
  const t = useTranslations("creator");
  const tx = useText();
  const locale = useLocale();
  return (
    <Dialog open={!!work} onOpenChange={(o) => !o && onClose()}>
      <DialogContent closeLabel={t("close")} className="max-w-[400px] p-0">
        {work && (
          <>
            <div className="relative">
              <img src={work.image} alt="" className="aspect-[9/14] w-full rounded-t-card object-cover" />
              <span className="absolute inset-0 m-auto flex size-14 items-center justify-center rounded-full bg-white/90 text-ink">
                <Play className="ml-0.5 size-6 fill-current" aria-hidden />
              </span>
            </div>
            <div className="p-5">
              <DialogTitle className="text-base">{tx(work.caption)}</DialogTitle>
              <DialogDescription className="mt-1 flex items-center gap-2 text-xs">
                <img src={creator.avatar} alt="" className="size-5 rounded-full" />@{creator.handle} · {formatDate(work.date, locale)}
              </DialogDescription>
              <div className="mt-4 flex items-center gap-5 text-sm text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Play className="size-4" aria-hidden />
                  {t("plays", { count: formatCompact(work.plays, locale) })}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Heart className="size-4" aria-hidden />
                  {formatCompact(work.likes, locale)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <PlatformIcon platform={work.platform} className="size-4" />
                </span>
              </div>
              <a
                href={work.url}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink underline-offset-4 hover:underline"
              >
                {t("openOriginal")}
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
