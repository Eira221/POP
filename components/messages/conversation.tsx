"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useDemo } from "@/lib/demo/store";
import { formatDate, useText } from "@/lib/demo/text";
import { cn } from "@/lib/utils";
import type { Message } from "@/types";

const TZ = "Asia/Kuala_Lumpur";
const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));

export function useMessageTime() {
  const t = useTranslations("msg");
  const locale = useLocale();
  const intl = locale === "zh" ? "zh-CN" : locale === "ms" ? "ms-MY" : "en-MY";
  const time = (iso: string) => new Intl.DateTimeFormat(intl, { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
  const day = (iso: string) => {
    const d = dayOf(iso);
    const today = dayOf(new Date().toISOString());
    const yesterday = dayOf(new Date(Date.now() - 864e5).toISOString());
    return d === today ? t("today") : d === yesterday ? t("yesterday") : formatDate(d, locale);
  };
  /** Short stamp for thread lists: time today, otherwise the day. */
  const short = (iso: string) => (dayOf(iso) === dayOf(new Date().toISOString()) ? time(iso) : day(iso));
  return { time, day, short };
}

/**
 * One private thread between the store and a creator, used by both sides.
 * `side` is who is reading: their own messages sit on the right in ink, the other side's on the left on paper.
 */
export function Conversation({ creatorId, side, className, empty }: { creatorId: string; side: "merchant" | "creator"; className?: string; empty?: React.ReactNode }) {
  const t = useTranslations("msg");
  const { messages, sendMessage, markRead } = useDemo();
  const { time, day } = useMessageTime();
  const tx = useText();
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const list = messages.filter((m) => m.creatorId === creatorId).sort((a, b) => a.at.localeCompare(b.at));
  const lastAt = list[list.length - 1]?.at;

  // Reading the thread marks it read; new messages scroll into view.
  useEffect(() => {
    markRead(creatorId, side);
    endRef.current?.scrollIntoView({ block: "end" });
  }, [creatorId, side, lastAt, markRead]);

  const send = () => {
    const v = text.trim();
    if (!v) return;
    sendMessage(creatorId, side, v);
    setText("");
  };

  // Group by day for the separators.
  const groups: { day: string; items: Message[] }[] = [];
  for (const m of list) {
    const d = dayOf(m.at);
    if (groups[groups.length - 1]?.day !== d) groups.push({ day: d, items: [] });
    groups[groups.length - 1].items.push(m);
  }

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
        {list.length === 0 ? (
          <div className="grid h-full place-items-center py-10 text-center text-sm text-ink-muted">{empty ?? t("emptyThread")}</div>
        ) : (
          groups.map((g) => (
            <div key={g.day}>
              <p className="my-3 text-center text-[11px] text-ink-faint">{day(g.items[0].at)}</p>
              <ul className="flex flex-col gap-1.5">
                {g.items.map((m, i) => {
                  const mine = m.from === side;
                  const tail = g.items[i + 1]?.from !== m.from;
                  return (
                    <li key={m.id} className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
                      <p
                        className={cn(
                          "max-w-[82%] whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 text-[15px] leading-snug",
                          mine ? "bg-kopi text-white" : "border border-line bg-surface text-ink",
                          tail && (mine ? "rounded-br-md" : "rounded-bl-md"),
                        )}
                      >
                        {tx(m.text)}
                      </p>
                      {tail && <span className="mt-1 px-1 text-[11px] tabular-nums text-ink-faint">{time(m.at)}</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
      <form
        className="flex items-end gap-2 border-t border-line bg-surface p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label htmlFor={`compose-${creatorId}`} className="sr-only">
          {t("placeholder")}
        </label>
        <textarea
          id={`compose-${creatorId}`}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends; Shift+Enter is a new line; never send mid-IME (Chinese input).
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={t("placeholder")}
          className="max-h-32 min-h-10 flex-1 resize-none rounded-[20px] border border-line bg-canvas px-4 py-2 text-[15px] leading-6 text-ink placeholder:text-ink-faint focus-visible:border-ink-faint focus-visible:outline-none"
          style={{ fieldSizing: "content" } as React.CSSProperties}
        />
        <button
          type="submit"
          disabled={!text.trim()}
          aria-label={t("send")}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-sambal text-white transition-colors hover:bg-sambal-hover disabled:bg-surface-2 disabled:text-ink-faint"
        >
          <ArrowUp className="size-5" aria-hidden />
        </button>
      </form>
    </div>
  );
}
