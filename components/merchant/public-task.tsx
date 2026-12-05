"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Logo } from "@/components/layout/logo";
import { TaskPreview } from "./task-preview";
import { DemoStoreProvider, activityStats, useDemo } from "@/lib/demo/store";

function Inner({ id }: { id: string }) {
  const t = useTranslations("preview");
  const { activities, collabs, applications, ready } = useDemo();
  const a = activities.find((x) => x.id === id && x.kind === "task");
  if (!ready) return null;
  if (!a?.task) return <p className="py-24 text-center text-ink-muted">{t("notFound")}</p>;
  return (
    <div className="mx-auto max-w-[440px] overflow-hidden bg-surface md:my-10 md:rounded-card md:border md:border-line">
      <TaskPreview title={a.title} task={a.task} cover={a.coverImage} remaining={activityStats(a, collabs, applications).remainingSlots} view="detail" frame={false} />
    </div>
  );
}

/** The share link for a task: the same detail a creator sees in the task square. */
export function PublicTask({ id }: { id: string }) {
  const t = useTranslations("preview");
  return (
    <DemoStoreProvider>
      <div className="min-h-svh bg-canvas">
        <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3">
          <Link href="/">
            <Logo />
          </Link>
          <LanguageSwitcher />
        </header>
        <Inner id={id} />
      </div>
    </DemoStoreProvider>
  );
}
