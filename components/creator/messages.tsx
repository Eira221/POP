"use client";

import { ArrowLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { Conversation, useMessageTime } from "@/components/messages/conversation";
import { StageBadge } from "@/components/merchant/stage-badge";
import { useCreator } from "./creator-shell";
import { CLOSED_STAGES, threadsFor, useDemo } from "@/lib/demo/store";
import { useText } from "@/lib/demo/text";
import { areaName, stores } from "@/lib/mock/merchant";
import { cn } from "@/lib/utils";

/**
 * 消息 on the creator side. The demo has one store, so the list has at most one row,
 * but it is laid out as a list so more stores drop in without a redesign.
 */
export function CreatorMessages() {
  const t = useTranslations("msg");
  const tx = useText();
  const locale = useLocale();
  const { creatorId } = useCreator();
  const { messages, reads, collabs, ready } = useDemo();
  const { short } = useMessageTime();
  if (!ready) return null;
  const thread = threadsFor(messages, reads.creator, "creator").find((x) => x.creatorId === creatorId);
  // A store shows up once there's a message or an order with it.
  const store = stores[0];
  const hasOrder = collabs.some((c) => c.creatorId === creatorId);

  return (
    <div>
      <h1 className="font-display text-[28px] leading-tight text-ink">{t("title")}</h1>
      {!thread && !hasOrder ? (
        <p className="py-16 text-center text-sm text-ink-muted">{t("creatorEmpty")}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-card border border-line bg-surface">
          <li>
            <Link href={`/creator/messages/${store.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2">
              <img src={store.image} alt="" className="size-12 shrink-0 rounded-full object-cover" />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={cn("truncate text-[15px] text-ink", thread?.unread ? "font-bold" : "font-semibold")}>{tx(store.name)}</span>
                  {thread?.last && <span className="shrink-0 text-[11px] tabular-nums text-ink-faint">{short(thread.last.at)}</span>}
                </span>
                <span className="mt-0.5 flex items-center justify-between gap-2">
                  <span className={cn("truncate text-[13px]", thread?.unread ? "text-ink" : "text-ink-muted")}>
                    {thread?.last ? `${thread.last.from === "creator" ? t("you") : ""}${tx(thread.last.text)}` : `${areaName(store.area, locale)} · ${t("sayHi")}`}
                  </span>
                  {!!thread?.unread && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-sambal px-1.5 text-[11px] font-bold text-white">{thread.unread}</span>}
                </span>
              </span>
            </Link>
          </li>
        </ul>
      )}
    </div>
  );
}

/** The thread with one store, filling the space between the top bar and the tabs. */
export function CreatorThread({ storeId }: { storeId: string }) {
  const t = useTranslations("msg");
  const tx = useText();
  const locale = useLocale();
  const { creatorId } = useCreator();
  const { collabs, activities, ready } = useDemo();
  const store = stores.find((s) => s.id === storeId) ?? stores[0];
  if (!ready) return null;
  const open = collabs.filter((c) => c.creatorId === creatorId && !CLOSED_STAGES.includes(c.stage));

  return (
    <div className="-mx-4 -mb-28 -mt-5 flex h-[calc(100svh-56px-56px-env(safe-area-inset-bottom))] flex-col">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-2 py-2">
        <Link href="/creator/messages" aria-label={t("back")} className="grid size-10 place-items-center rounded-control text-ink-muted hover:bg-surface-2 hover:text-ink">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <img src={store.image} alt="" className="size-9 rounded-full object-cover" />
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-semibold text-ink">{tx(store.name)}</h1>
          <p className="truncate text-xs text-ink-muted">{areaName(store.area, locale)}</p>
        </div>
      </header>
      {open.length > 0 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-line bg-surface px-4 py-2">
          {open.map((o) => {
            const a = activities.find((x) => x.id === o.activityId);
            return (
              <Link key={o.id} href={`/creator/c/${o.id}`} className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line px-2.5 py-1 text-xs text-ink hover:border-ink-faint">
                <span className="max-w-[140px] truncate">{a ? tx(a.title) : o.id}</span>
                <StageBadge stage={o.stage} className="px-2" />
              </Link>
            );
          })}
        </div>
      )}
      <Conversation creatorId={creatorId} side="creator" className="min-h-0 flex-1" empty={t("startWith", { name: tx(store.name) })} />
    </div>
  );
}
