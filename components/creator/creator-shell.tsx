"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname as useRawPathname } from "next/navigation";
import { Handshake, MessageCircle, Search, UserRound, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/routing";
import { Logo } from "@/components/layout/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Button } from "@/components/ui/button";
import { DemoStoreProvider, threadsFor, useDemo } from "@/lib/demo/store";
import { groupCollabs, creatorIdByHandle } from "@/lib/demo/creator";
import { getSession, signOut, type Session } from "@/lib/demo/session";
import { cn, EASE } from "@/lib/utils";
import { motion, useReducedMotion } from "framer-motion";
import { PageFade } from "@/components/ui/page-fade";

const Ctx = createContext<{ session: Session; creatorId: string } | null>(null);
export function useCreator() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCreator must be used inside CreatorShell");
  return v;
}

// 合作 first: what a creator opens the app for is "is there anything I need to do".
// 消息 was added at Eira's request (DESIGN-CREATOR §10 had left private messages out).
const TABS = [
  { href: "/creator", key: "collabs", icon: Handshake, match: (p: string) => p === "/creator" || p.startsWith("/creator/c/") },
  { href: "/creator/opportunities", key: "opportunities", icon: Search, match: (p: string) => p.startsWith("/creator/opportunities") },
  { href: "/creator/messages", key: "messages", icon: MessageCircle, match: (p: string) => p.startsWith("/creator/messages") },
  { href: "/creator/earnings", key: "earnings", icon: Wallet, match: (p: string) => p.startsWith("/creator/earnings") },
  { href: "/creator/me", key: "me", icon: UserRound, match: (p: string) => p === "/creator/me" || p.startsWith("/creator/me/") },
] as const;

function Badge({ n, label }: { n: number; label: string }) {
  if (!n) return null;
  return (
    <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-sambal px-1 text-[10px] font-bold leading-none text-white" aria-label={label}>
      {n > 9 ? "9+" : n}
    </span>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const t = useTranslations("cr");
  const pathname = usePathname();
  const { creatorId } = useCreator();
  const { collabs, messages, reads, ready } = useDemo();
  const todo = ready ? groupCollabs(collabs, creatorId).todo.length : 0;
  const unread = ready ? threadsFor(messages, reads.creator, "creator").find((x) => x.creatorId === creatorId)?.unread ?? 0 : 0;
  const reduce = useReducedMotion();
  const counts: Partial<Record<(typeof TABS)[number]["key"], number>> = { collabs: todo, messages: unread };

  return (
    <div className="min-h-[100svh] bg-canvas">
      {/* One 480px column at every width; on wide screens it sits centred between two rules. No phone frame. */}
      <div className="mx-auto min-h-[100svh] w-full max-w-[480px] bg-canvas md:border-x md:border-line">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/95 px-4 backdrop-blur-0">
          <Link href="/creator" aria-label={t("home.homeLabel")}>
            <Logo />
          </Link>
          <LanguageSwitcher variant="menu" />
        </header>
        <main className="px-4 pb-28 pt-5">
          <PageFade id={pathname}>{children}</PageFade>
        </main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]" aria-label={t("tabs.label")}>
        <div className="mx-auto grid max-w-[480px] grid-cols-5">
          {TABS.map((tab) => {
            const active = tab.match(pathname);
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium leading-none", active ? "text-sambal" : "text-ink-muted")}
              >
                {active && <motion.span layoutId="cr-tab-active" className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-sambal" transition={{ duration: reduce ? 0 : 0.28, ease: EASE }} aria-hidden />}
                <span className="relative">
                  <tab.icon className="size-5 stroke-[1.75]" aria-hidden />
                  <Badge n={counts[tab.key] ?? 0} label={t("tabs.badge", { n: counts[tab.key] ?? 0 })} />
                </span>
                <span className="max-w-full truncate leading-tight">{t(`tabs.${tab.key}`)}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

/** Guards /creator: no session → login; a merchant session → ask to switch account. */
export function CreatorShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("cr");
  const router = useRouter();
  const rawPath = useRawPathname();
  const [session, setSession] = useState<Session | null | "merchant">(null);

  useEffect(() => {
    const s = getSession();
    if (!s) {
      router.replace(`/login?next=${encodeURIComponent(rawPath + window.location.search)}`);
      return;
    }
    setSession(s.role === "creator" ? s : "merchant");
  }, [rawPath, router]);

  if (!session) return <div className="min-h-[100svh] bg-canvas" />;
  if (session === "merchant") {
    return (
      <div className="mx-auto flex min-h-[100svh] max-w-[420px] flex-col items-start justify-center gap-4 px-6">
        <Logo />
        <h1 className="font-display text-2xl text-ink">{t("guard.title")}</h1>
        <p className="text-sm text-ink-muted">{t("guard.body")}</p>
        <div className="flex gap-2">
          <Button
            onClick={() => {
              signOut();
              router.replace("/login?next=/creator");
            }}
          >
            {t("guard.switch")}
          </Button>
          <Button variant="outline" asChild>
            <Link href="/app">{t("guard.back")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <DemoStoreProvider>
      <Ctx.Provider value={{ session, creatorId: creatorIdByHandle(session.creatorHandle) }}>
        <Frame>{children}</Frame>
      </Ctx.Provider>
    </DemoStoreProvider>
  );
}

/** Section title used across creator pages. */
export function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-2 mt-7 flex items-baseline justify-between gap-3 first:mt-0">
      <h2 className="text-[13px] font-semibold text-ink">{children}</h2>
      {aside}
    </div>
  );
}
