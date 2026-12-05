"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname as useRawPathname } from "next/navigation";
import { ClipboardList, LogOut, Megaphone, MessageCircle, PanelLeftClose, PanelLeftOpen, RotateCcw, Store, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link, usePathname, useRouter } from "@/i18n/routing";
import { Logo } from "@/components/layout/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DemoStoreProvider, threadsFor, useDemo } from "@/lib/demo/store";
import { getSession, signOut, type Session } from "@/lib/demo/session";
import { currentStore, areaName } from "@/lib/mock/merchant";
import { useText } from "@/lib/demo/text";
import { cn, EASE } from "@/lib/utils";
import { motion, useReducedMotion } from "framer-motion";
import { PageFade } from "@/components/ui/page-fade";

// First-level navigation per PRD §1: 订单管理 / 营销计划 / 任务广场.
const NAV = [
  { href: "/app", key: "orders", icon: ClipboardList, match: (p: string) => p === "/app" },
  { href: "/app/campaigns", key: "campaigns", icon: Megaphone, match: (p: string) => p.startsWith("/app/campaigns") },
  { href: "/app/tasks", key: "taskSquare", icon: Store, match: (p: string) => p.startsWith("/app/tasks") },
  // 消息: private messages with creators (added after PRD §1, at Eira's request).
  { href: "/app/messages", key: "messages", icon: MessageCircle, match: (p: string) => p.startsWith("/app/messages") },
] as const;

/** Unread private messages for the store. */
function useUnread() {
  const { messages, reads, ready } = useDemo();
  return ready ? threadsFor(messages, reads.merchant, "merchant").reduce((n, th) => n + th.unread, 0) : 0;
}

const ShellCtx = createContext<{ collapsed: boolean; setCollapsed: (v: boolean) => void }>({ collapsed: false, setCollapsed: () => {} });
export const useShell = () => useContext(ShellCtx);

function StoreBadge({ compact, tone = "ink" }: { compact?: boolean; tone?: "ink" | "light" }) {
  const tx = useText();
  const locale = useLocale();
  return (
    <div className="flex min-w-0 items-center gap-3">
      <img src={currentStore.image} alt="" className="size-9 shrink-0 rounded-full object-cover" />
      {!compact && (
        <div className="min-w-0 text-left">
          <p className={cn("truncate text-sm font-semibold", tone === "light" ? "text-white" : "text-ink")}>{tx(currentStore.name)}</p>
          <p className={cn("truncate text-xs", tone === "light" ? "text-kopi-muted" : "text-ink-muted")}>{areaName(currentStore.area, locale)}</p>
        </div>
      )}
    </div>
  );
}

function AccountActions({ session, onDone }: { session: Session; onDone?: () => void }) {
  const t = useTranslations("app");
  const { reset } = useDemo();
  const router = useRouter();
  return (
    <div className="flex flex-col gap-1">
      <p className="px-2 pb-2 text-xs text-ink-faint">
        {session.name} · {session.email}
      </p>
      <button
        type="button"
        onClick={() => {
          reset();
          toast.success(t("resetDone"));
          onDone?.();
        }}
        className="flex items-center gap-2 rounded-control px-2 py-2 text-sm text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
      >
        <RotateCcw className="size-4" aria-hidden />
        {t("resetDemo")}
      </button>
      <button
        type="button"
        onClick={() => {
          signOut();
          router.replace("/login");
        }}
        className="flex items-center gap-2 rounded-control px-2 py-2 text-sm text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
      >
        <LogOut className="size-4" aria-hidden />
        {t("logout")}
      </button>
    </div>
  );
}

function Shell({ session, children }: { session: Session; children: React.ReactNode }) {
  const t = useTranslations("app");
  const pathname = usePathname();
  const { collapsed, setCollapsed } = useShell();
  const [menuOpen, setMenuOpen] = useState(false);
  const unread = useUnread();
  const reduce = useReducedMotion();

  return (
    <div className="min-h-[100svh] bg-canvas">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-surface transition-[width] duration-slow ease-out md:flex",
          collapsed ? "w-[72px]" : "w-[232px]",
        )}
      >
        <div className={cn("flex h-16 items-center", collapsed ? "flex-col justify-center gap-2 pt-4 h-auto" : "justify-between px-5")}>
          {collapsed && (
            <Link href="/app">
              <Logo markOnly />
            </Link>
          )}
          {!collapsed && (
            <Link href="/app">
              <Logo />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? t("expand") : t("collapse")}
            className="grid size-9 place-items-center rounded-control text-ink-faint transition-colors hover:bg-surface-2 hover:text-ink"
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        </div>
        <nav className="mt-2 flex flex-col gap-1 px-3" aria-label={t("navLabel")}>
          {NAV.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.key}
                href={item.href}
                title={collapsed ? t(item.key) : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative isolate flex min-h-10 items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium transition-colors duration-fast",
                  collapsed && "justify-center px-0",
                  active ? "text-sambal-hover" : "text-ink-muted hover:bg-surface-2 hover:text-ink",
                )}
              >
                {/* The highlight slides from the old item to the new one. */}
                {active && <motion.span layoutId="nav-active" className="absolute inset-0 -z-10 rounded-control bg-sambal-soft" transition={{ duration: reduce ? 0 : 0.28, ease: EASE }} aria-hidden />}
                <span className="relative">
                  <item.icon className="size-[18px] shrink-0 stroke-[2]" aria-hidden />
                  {item.key === "messages" && unread > 0 && collapsed && <span className="absolute -right-1 -top-1 size-2 rounded-full bg-sambal" aria-hidden />}
                </span>
                {!collapsed && t(item.key)}
                {!collapsed && item.key === "messages" && unread > 0 && (
                  <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-sambal px-1.5 text-[11px] font-bold text-white" aria-label={t("unread", { n: unread })}>
                    {unread}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        {!collapsed && <LanguageSwitcher className="mx-5 mt-auto self-start" />}
        <div className={cn("border-t border-line p-3", collapsed ? "mt-auto" : "mt-4")}>
          <details className="group">
            <summary className={cn("flex cursor-pointer list-none items-center rounded-control p-2 hover:bg-surface-2", collapsed && "justify-center")}>
              <StoreBadge compact={collapsed} />
            </summary>
            <div className="mt-2 rounded-control border border-line bg-surface p-2">
              <AccountActions session={session} />
            </div>
          </details>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/95 px-4 md:hidden">
        <Link href="/app">
          <Logo />
        </Link>
        <LanguageSwitcher />
      </header>

      <div className={cn("pb-24 transition-[padding] duration-slow ease-out md:pb-0", collapsed ? "md:pl-[72px]" : "md:pl-[232px]")}>
        <PageFade id={pathname}>{children}</PageFade>
      </div>

      {/* Mobile bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden" aria-label={t("navLabel")}>
        {NAV.map((item) => {
          const active = item.match(pathname);
          return (
            <Link key={item.key} href={item.href} aria-current={active ? "page" : undefined} className={cn("relative flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium", active ? "text-sambal" : "text-ink-muted")}>
              {active && <motion.span layoutId="tab-active" className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-sambal" transition={{ duration: reduce ? 0 : 0.28, ease: EASE }} aria-hidden />}
              <span className="relative">
                <item.icon className="size-5 stroke-[1.75]" aria-hidden />
                {item.key === "messages" && unread > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-sambal px-1 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>
                )}
              </span>
              {t(`${item.key}Short`)}
            </Link>
          );
        })}
        <button type="button" onClick={() => setMenuOpen(true)} className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium text-ink-muted">
          <UserRound className="size-5 stroke-[1.75]" aria-hidden />
          {t("me")}
        </button>
      </nav>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent closeLabel={t("close")} className="max-w-[320px] p-6 pt-16">
          <SheetTitle className="sr-only">{t("me")}</SheetTitle>
          <StoreBadge />
          <div className="mt-6">
            <AccountActions session={session} onDone={() => setMenuOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** Guards /app: without a merchant session, go to login and come back afterwards. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const rawPath = useRawPathname();
  const [session, setSession] = useState<Session | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const s = getSession();
    if (!s) {
      const next = rawPath + window.location.search;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    if (s.role !== "merchant") {
      router.replace("/creator");
      return;
    }
    setSession(s);
  }, [rawPath, router]);

  if (!session) return <div className="min-h-[100svh] bg-canvas" />;

  return (
    <DemoStoreProvider>
      <ShellCtx.Provider value={{ collapsed, setCollapsed }}>
        <Shell session={session}>{children}</Shell>
      </ShellCtx.Provider>
    </DemoStoreProvider>
  );
}

/** Breadcrumb, title and the page's one primary action. */
export function PageHeader({
  crumbs,
  title,
  description,
  actions,
}: {
  crumbs?: { label: string; href?: string }[];
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 pb-6 pt-6 md:flex-row md:items-end md:justify-between md:pt-10">
      <div className="min-w-0">
        {crumbs && crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1.5 text-small text-ink-muted">
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1.5">
                {i > 0 && <span aria-hidden>/</span>}
                {c.href ? (
                  <Link href={c.href} className="transition-colors hover:text-ink">
                    {c.label}
                  </Link>
                ) : (
                  <span>{c.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="font-display text-[28px] leading-tight text-ink md:text-h1">{title}</h1>
        {description && <div className="mt-2 text-sm text-ink-muted">{description}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
