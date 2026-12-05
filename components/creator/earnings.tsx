"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Segmented } from "@/components/ui/form-controls";
import { useCollabContext } from "./collab-card";
import { useCreator } from "./creator-shell";
import { useDemo } from "@/lib/demo/store";
import { earningsOf } from "@/lib/demo/creator";
import { formatDate } from "@/lib/demo/text";
import { getProfile, TODAY } from "@/lib/mock/merchant";
import { formatRM } from "@/lib/utils";
import type { Collaboration } from "@/types";

function Row({ c }: { c: Collaboration }) {
  const t = useTranslations("cr.earnings");
  const locale = useLocale();
  const { storeName } = useCollabContext(c);
  const status = c.stage === "done" ? "paid" : c.stage === "cancelled" ? "cancelled" : "pending";
  const exchange = c.fee.type === "experience";
  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink">
          {storeName} <span className="ml-1 text-[11px] font-normal tabular-nums text-ink-faint">{c.id.toUpperCase()}</span>
        </p>
        <p className="text-xs tabular-nums text-ink-muted">{formatDate(c.updatedAt, locale)}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold tabular-nums text-ink">{exchange ? t("exchange") : formatRM(c.fee.amount ?? 0)}</p>
        <p className={status === "paid" ? "text-xs text-success" : "text-xs text-ink-muted"}>{exchange ? t("noCash") : t(`status.${status}`)}</p>
      </div>
    </li>
  );
}

/** 收益: what's been paid, what's pending. Calm, not a scoreboard. */
export function Earnings() {
  const t = useTranslations("cr.earnings");
  const { creatorId } = useCreator();
  const { collabs, ready } = useDemo();
  const [range, setRange] = useState<"all" | "month">("all");
  if (!ready) return null;
  const e = earningsOf(collabs, creatorId);
  const month = TODAY.slice(0, 7);
  const rows = range === "all" ? e.rows : e.rows.filter((c) => c.updatedAt.startsWith(month));
  const tracked = getProfile(creatorId).trackedVisits;

  return (
    <div>
      <h1 className="text-[13px] font-semibold text-ink-muted">{t("title")}</h1>
      <div className="mt-2 flex items-end justify-between gap-4">
        <div>
          <p className="font-display text-[34px] leading-none tabular-nums text-ink">{formatRM(e.pending)}</p>
          <p className="mt-1.5 text-[13px] text-ink-muted">{t("pending", { n: e.pendingCount })}</p>
        </div>
        <div className="text-right">
          <p className="text-[15px] font-semibold tabular-nums text-ink">{formatRM(e.paid)}</p>
          <p className="text-[13px] text-ink-muted">{t("paid")}</p>
        </div>
      </div>
      {(e.exchanges > 0 || e.unpriced > 0) && (
        <p className="mt-3 text-[13px] text-ink-muted">
          {[e.exchanges > 0 && t("exchanges", { n: e.exchanges }), e.unpriced > 0 && t("unpriced", { n: e.unpriced })].filter(Boolean).join(" · ")}
        </p>
      )}

      <Segmented<"all" | "month">
        className="mt-6"
        size="sm"
        value={range}
        onChange={setRange}
        options={[
          { value: "all", label: t("all") },
          { value: "month", label: t("month") },
        ]}
      />
      {rows.length ? (
        <ul className="mt-2 divide-y divide-line">
          {rows.map((c) => (
            <Row key={c.id} c={c} />
          ))}
        </ul>
      ) : (
        <p className="py-10 text-center text-sm text-ink-muted">{t("empty")}</p>
      )}

      {tracked ? (
        <p className="mt-6 border-t border-line pt-4 text-sm text-ink">
          {t.rich("tracked", { n: tracked, b: (chunks) => <span className="font-semibold tabular-nums text-success">{chunks}</span> })}
          <span className="block text-xs text-ink-muted">{t("trackedSource")}</span>
        </p>
      ) : null}
      <p className="mt-4 text-xs text-ink-faint">{t("rules")}</p>
    </div>
  );
}
