"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { StageBadge } from "@/components/merchant/stage-badge";
import { DueText } from "@/components/merchant/order-drawer";
import { StageProgress, actionKey, useCollabContext, useWaitingLine } from "./collab-card";
import { Receipt } from "./receipt";
import { CollabSheets, useTermRows, type SheetKind } from "./sheets";
import { useCreator } from "./creator-shell";
import { ownerOf, useDemo } from "@/lib/demo/store";
import { formatDate, useText } from "@/lib/demo/text";
import { formatRM, cn } from "@/lib/utils";
import type { Collaboration } from "@/types";

/** Which stamp the order slip carries for a stage (DESIGN-CREATOR §4.1). */
function stampFor(stage: Collaboration["stage"]): string | null {
  if (stage === "awaiting_reply") return null;
  if (stage === "quoted" || stage === "negotiating") return "priced";
  if (stage === "awaiting_check") return "submitted";
  if (stage === "done") return "accepted";
  if (stage === "declined" || stage === "cancelled") return stage;
  return "confirmed";
}

/** Which sheet the creator's one button opens. */
function sheetFor(c: Collaboration): SheetKind | null {
  const a = actionKey(c);
  if (a === "quote") return "quote";
  if (a === "accept") return "accept";
  if (a === "checkin") return "checkin";
  if (a === "draft" || a === "redraft") return "draft";
  if (a === "publish") return "publish";
  return null;
}

export function CollabDetail({ id }: { id: string }) {
  const t = useTranslations("cr");
  const { collabs, ready } = useDemo();
  const { creatorId } = useCreator();
  const c = collabs.find((x) => x.id === id && x.creatorId === creatorId);
  if (!ready) return null;
  if (!c) return <p className="py-16 text-center text-ink-muted">{t("detail.notFound")}</p>;
  return <Body c={c} />;
}

function Body({ c }: { c: Collaboration }) {
  const t = useTranslations("cr");
  const tEv = useTranslations("cr.events");
  const locale = useLocale();
  const tx = useText();
  const { updateCollab } = useDemo();
  const ctx = useCollabContext(c);
  const rows = useTermRows(c);
  const wait = useWaitingLine();
  const [kind, setKind] = useState<SheetKind | null>(null);
  const [played, setPlayed] = useState(0);

  // Opened from a card's button: open its sheet straight away.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("do") === "1") {
      setKind(sheetFor(c));
      window.history.replaceState(null, "", window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const owner = ownerOf(c.stage);
  const action = actionKey(c);
  const stamp = stampFor(c.stage);

  const onDone = (k: SheetKind) => {
    // The receipt slides up only after accepting or sending a draft; everything else is a toast.
    if (k === "accept" || k === "draft") setPlayed((n) => n + 1);
    toast.success(t(`toast.${k}`));
  };

  const nextLine = () => {

    switch (c.stage) {
      case "awaiting_reply":
        return c.fee.type === "creator_quote" ? t("next.awaiting_reply_quote", { min: formatRM(c.fee.min ?? 0), max: formatRM(c.fee.amount ?? 0) }) : t("next.awaiting_reply");
      case "negotiating":
        return t("next.negotiating", { amount: formatRM(c.counterQuote ?? 0), quote: formatRM(c.quote ?? 0) });
      case "awaiting_visit":
        return t("next.awaiting_visit", { slot: (c.visitSlot ? tx(c.visitSlot) : "—") });
      case "awaiting_draft":
        return t("next.awaiting_draft", { v: c.draftVersion + 1 });
      case "revising":
        return t("next.revising", { note: tx(c.revisionNote) });
      case "awaiting_publish":
        return t("next.awaiting_publish");
      case "declined":
      case "cancelled":
        return c.cancelReason ? t("next.closedReason", { reason: tx(c.cancelReason) }) : t(`end.${c.stage}`);
      case "done":
        return t("next.done");
      default:
        return wait(c);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <Link href="/creator" className="-ml-2 inline-flex h-10 items-center gap-1 rounded-control px-2 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden />
          <span className="tabular-nums">{t("detail.back", { no: c.id.toUpperCase() })}</span>
        </Link>
        <StageBadge stage={c.stage} />
      </div>

      <div className="mt-3 flex items-center gap-3 rounded-card border border-line bg-surface p-3">
        <img src={ctx.activity?.coverImage} alt="" className="size-11 shrink-0 rounded-[10px] object-cover" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-semibold text-ink">{ctx.storeName}</h1>
          <p className="truncate text-xs text-ink-muted">
            {ctx.title} · {ctx.area}
          </p>
        </div>
        <Button asChild size="sm" variant="ghost" className="shrink-0">
          <Link href="/creator/messages">
            <MessageCircle />
            {t("detail.message")}
          </Link>
        </Button>
      </div>

      {/* Your turn / waiting on the shop: the page's only solid button lives here. */}
      <section className={cn("mt-4 rounded-card border bg-surface p-4", owner === "creator" ? "border-sambal/40" : "border-line")}>
        <div className="flex items-center justify-between gap-3">
          <h2 className={cn("text-sm font-semibold", owner === "creator" ? "text-ink" : "text-ink-muted")}>
            {owner === "creator" ? t("next.mine") : owner === "merchant" ? t("next.theirs") : t("next.closed")}
          </h2>
          {owner !== "none" && <DueText due={c.due} stage={c.stage} className="text-xs" />}
        </div>
        <p className={cn("mt-2 text-[15px] leading-relaxed", c.stage === "revising" ? "rounded-control bg-warning/15 px-3 py-2 text-ink" : "text-ink")}>{nextLine()}</p>
        {owner === "creator" && action && (
          <div className="mt-4 flex flex-col gap-2">
            <Button
              size="lg"
              className="w-full"
              onClick={() => {
                if (c.stage === "negotiating") {
                  updateCollab(c.id, { type: "simulate_accept_counter" });
                  toast.success(t("toast.acceptCounter"));
                } else setKind(sheetFor(c));
              }}
            >
              {t(`action.${action}`)}
            </Button>
            {c.stage === "awaiting_reply" && (
              <Button variant="ghost" className="w-full text-ink-muted" onClick={() => setKind("decline")}>
                {t("action.decline")}
              </Button>
            )}
          </div>
        )}
        {owner === "merchant" && (
          <button
            type="button"
            onClick={() => {
              updateCollab(c.id, { type: "remind" });
              toast(t("toast.reminded"));
            }}
            className="mt-3 text-sm text-ink-muted underline underline-offset-4 hover:text-ink"
          >
            {t("next.remind")}
          </button>
        )}
      </section>

      <section className="mt-4 rounded-card border border-line bg-surface p-4">
        <StageProgress stage={c.stage} />
      </section>

      <div className="mt-5">
        <Receipt
          key={played}
          play={played > 0}
          head={t("receipt.head")}
          no={c.id.toUpperCase()}
          sub={`${ctx.storeName} · ${ctx.area}`}
          rows={rows}
          stamp={stamp ? { top: t(`stamp.${stamp}Top`), main: t(`stamp.${stamp}`) } : undefined}
          footer={c.postUrl ? <a href={c.postUrl} target="_blank" rel="noreferrer" className="break-all underline underline-offset-4">{t("detail.post")}</a> : null}
        />
      </div>

      <section className="mt-6">
        <h2 className="mb-3 text-[13px] font-semibold text-ink">{t("detail.history")}</h2>
        <ol className="flex flex-col gap-2 border-l border-line pl-4">
          {[...c.history].reverse().map((h, i) => (
            <li key={i} className="relative flex items-start justify-between gap-3 text-sm text-ink">
              <span className={cn("absolute -left-[21px] top-2 size-2 rounded-full border-2 border-canvas", i === 0 ? "bg-sambal" : "bg-ink-faint")} aria-hidden />
              <span>{tEv(h.key, Object.fromEntries(Object.entries(h.params ?? {}).map(([k, v]) => [k, typeof v === "string" ? tx(v) : v])))}</span>
              <span className="shrink-0 text-xs tabular-nums text-ink-faint">{formatDate(h.at, locale)}</span>
            </li>
          ))}
        </ol>
      </section>

      <CollabSheets collab={c} kind={kind} setKind={setKind} onDone={onDone} />
    </div>
  );
}
