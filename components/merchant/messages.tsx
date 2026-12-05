"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, MessageCircle, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/app/app-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Conversation, useMessageTime } from "@/components/messages/conversation";
import { CreatorDrawer } from "./creator-drawer";
import { StageBadge } from "./stage-badge";
import { CLOSED_STAGES, threadsFor, useDemo } from "@/lib/demo/store";
import { useText } from "@/lib/demo/text";
import { creatorOf, creators } from "@/lib/mock/creators";
import { cn } from "@/lib/utils";

/** 消息: private threads with creators. Opened from the 私信 button on any creator profile (?c=<creatorId>). */
export function MerchantMessages() {
  const t = useTranslations("msg");
  const tx = useText();
  const { messages, reads, collabs, activities, ready } = useDemo();
  const { short } = useMessageTime();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [profile, setProfile] = useState<string | null>(null);

  const param = useSearchParams().get("c");
  useEffect(() => {
    if (param && creators.some((x) => x.id === param)) {
      setSel(param);
      setProfile(null);
    }
  }, [param]);

  const threads = useMemo(() => {
    const list = threadsFor(messages, reads.merchant, "merchant");
    // A creator opened via 私信 with no messages yet still gets a row at the top.
    if (sel && !list.some((x) => x.creatorId === sel)) return [{ creatorId: sel, last: undefined, messages: [], unread: 0 }, ...list];
    return list;
  }, [messages, reads.merchant, sel]);

  // Desktop opens the newest thread by default; phones start on the list.
  useEffect(() => {
    if (ready && !sel && threads[0] && window.matchMedia("(min-width: 1024px)").matches) setSel(threads[0].creatorId);
  }, [ready, sel, threads]);

  if (!ready) return null;
  const needle = q.trim().toLowerCase();
  const shown = threads.filter((th) => {
    const c = creators.find((x) => x.id === th.creatorId);
    return !needle || c?.handle.toLowerCase().includes(needle) || c?.name.toLowerCase().includes(needle);
  });
  const creator = creators.find((x) => x.id === sel);
  const orders = collabs.filter((c) => c.creatorId === sel && !CLOSED_STAGES.includes(c.stage));
  const unreadTotal = threads.reduce((n, th) => n + th.unread, 0);

  return (
    <div className="container max-w-[1200px]">
      <div className={cn(sel && "hidden lg:block")}>
        <PageHeader title={t("title")} description={unreadTotal ? t("unreadLine", { n: unreadTotal }) : t("allRead")} />
      </div>
      <div className="grid gap-4 pb-8 lg:h-[calc(100svh-180px)] lg:min-h-[520px] lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* Thread list */}
        <section className={cn("flex min-h-0 flex-col overflow-hidden rounded-card border border-line bg-surface", sel && "hidden lg:flex")}>
          <div className="border-b border-line p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="pl-9" />
            </div>
          </div>
          {shown.length === 0 ? (
            <p className="p-6 text-center text-sm text-ink-muted">{threads.length ? t("noMatch") : t("emptyList")}</p>
          ) : (
            <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
              {shown.map((th) => {
                const c = creatorOf(th.creatorId);
                const active = th.creatorId === sel;
                return (
                  <li key={th.creatorId}>
                    <button
                      type="button"
                      onClick={() => setSel(th.creatorId)}
                      aria-current={active ? "true" : undefined}
                      className={cn("flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-fast", active ? "bg-sambal-soft/60" : "hover:bg-surface-2")}
                    >
                      <img src={c.avatar} alt="" className="size-11 shrink-0 rounded-full object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className={cn("truncate text-sm text-ink", th.unread ? "font-bold" : "font-semibold")}>@{c.handle}</span>
                          {th.last && <span className="shrink-0 text-[11px] tabular-nums text-ink-faint">{short(th.last.at)}</span>}
                        </span>
                        <span className="mt-0.5 flex items-center justify-between gap-2">
                          <span className={cn("truncate text-[13px]", th.unread ? "text-ink" : "text-ink-muted")}>
                            {th.last ? `${th.last.from === "merchant" ? t("you") : ""}${tx(th.last.text)}` : t("newThread")}
                          </span>
                          {th.unread > 0 && (
                            <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-sambal px-1.5 text-[11px] font-bold text-white" aria-label={t("unread", { n: th.unread })}>
                              {th.unread}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Conversation */}
        <section className={cn("flex min-h-[70svh] flex-col overflow-hidden rounded-card border border-line bg-canvas lg:min-h-0", !sel && "hidden lg:flex")}>
          {creator ? (
            <>
              <header className="flex items-center gap-3 border-b border-line bg-surface px-3 py-2.5 md:px-4">
                <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSel(null)} aria-label={t("back")}>
                  <ArrowLeft />
                </Button>
                <img src={creator.avatar} alt="" className="size-10 rounded-full object-cover" />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[15px] font-semibold text-ink">{creator.name}</h2>
                  <p className="truncate text-xs text-ink-muted">@{creator.handle}</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => setProfile(creator.id)}>
                  {t("profile")}
                </Button>
              </header>
              {orders.length > 0 && (
                <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-line bg-surface px-4 py-2">
                  {orders.map((o) => {
                    const a = activities.find((x) => x.id === o.activityId);
                    return (
                      <span key={o.id} className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line px-2.5 py-1 text-xs text-ink">
                        <span className="max-w-[160px] truncate">{a ? tx(a.title) : o.id}</span>
                        <StageBadge stage={o.stage} className="px-2" />
                      </span>
                    );
                  })}
                </div>
              )}
              <Conversation creatorId={creator.id} side="merchant" className="min-h-0 flex-1" empty={t("startWith", { name: creator.name.split(" ")[0] })} />
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-8 text-center text-sm text-ink-muted">
              <span>
                <MessageCircle className="mx-auto mb-3 size-6 text-ink-faint" aria-hidden />
                {t("pickOne")}
              </span>
            </div>
          )}
        </section>
      </div>
      <CreatorDrawer creatorId={profile} onClose={() => setProfile(null)} />
    </div>
  );
}
