"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { CollabCard } from "./collab-card";
import { SectionTitle, useCreator } from "./creator-shell";
import { useDemo } from "@/lib/demo/store";
import { groupCollabs } from "@/lib/demo/creator";

function useGreeting() {
  const [h, setH] = useState<number | null>(null);
  useEffect(() => setH(new Date().getHours()), []);
  if (h === null) return "afternoon";
  return h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
}

/** 合作首页: what needs me, what's running, what's done. */
export function CreatorHome() {
  const t = useTranslations("cr.home");
  const { session, creatorId } = useCreator();
  const { collabs, ready } = useDemo();
  const greet = useGreeting();
  const [showAllTodo, setShowAllTodo] = useState(false);
  if (!ready) return null;
  const { todo, active, past } = groupCollabs(collabs, creatorId);
  const first = session.name.split(" ")[0];
  const todoShown = showAllTodo ? todo : todo.slice(0, 3);

  if (!todo.length && !active.length && !past.length) {
    return (
      <div className="flex flex-col items-center px-4 py-16 text-center">
        <div className="receipt-shadow w-40">
          <div className="receipt-paper flex h-28 flex-col justify-center gap-2 px-4">
            <span className="rule-dashed" />
            <span className="rule-dashed" />
            <span className="rule-dashed" />
          </div>
        </div>
        <h1 className="mt-6 font-display text-2xl text-ink">{t("emptyTitle")}</h1>
        <p className="mt-2 text-sm text-ink-muted">{t("emptyBody")}</p>
        <Button asChild className="mt-6">
          <Link href="/creator/opportunities">{t("seeOpportunities")}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <p className="text-[13px] text-ink-muted">{t(`greeting.${greet}`, { name: first })}</p>
      <h1 className="mt-1 font-display text-[28px] leading-tight text-ink">{todo.length ? t("title", { n: todo.length }) : t("titleNone")}</h1>
      {!todo.length && (
        <Link href="/creator/opportunities" className="mt-1 inline-flex items-center gap-1 text-sm text-ink-muted underline-offset-4 hover:text-ink hover:underline">
          {t("noneHint")}
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      )}

      {todo.length > 0 && (
        <section className="mt-6">
          <SectionTitle>{t("todo")}</SectionTitle>
          <div className="flex flex-col gap-2.5">
            {todoShown.map((c) => (
              <CollabCard key={c.id} collab={c} />
            ))}
          </div>
          {todo.length > 3 && !showAllTodo && (
            <button type="button" onClick={() => setShowAllTodo(true)} className="mt-2 flex w-full items-center justify-center gap-1 py-2 text-sm text-ink-muted hover:text-ink">
              {t("more", { n: todo.length - 3 })}
              <ChevronDown className="size-4" aria-hidden />
            </button>
          )}
        </section>
      )}

      {active.length > 0 && (
        <section className="mt-6">
          <SectionTitle>{t("active")}</SectionTitle>
          <div className="flex flex-col gap-2.5">
            {active.map((c) => (
              <CollabCard key={c.id} collab={c} />
            ))}
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section className="mt-6">
          <SectionTitle>{t("past")}</SectionTitle>
          <div className="flex flex-col gap-2.5">
            {past.slice(0, 2).map((c) => (
              <CollabCard key={c.id} collab={c} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
