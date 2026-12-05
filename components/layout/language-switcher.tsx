"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { Languages } from "lucide-react";
import { usePathname, useRouter, routing, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/** `pills`: EN / 中文 / BM side by side. `menu`: one compact control for tight top bars (creator side). */
export function LanguageSwitcher({ className, variant = "pills" }: { className?: string; variant?: "pills" | "menu" }) {
  const t = useTranslations("language");
  const tNav = useTranslations("nav");
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const switchTo = (next: Locale) => {
    if (next === locale) return;
    // Keep the query string (e.g. ?q=...) when switching language.
    const qs = window.location.search.replace(/^\?/, "");
    const href = qs ? `${pathname}?${qs}` : pathname;
    startTransition(() => router.replace(href, { locale: next, scroll: false }));
  };

  if (variant === "menu") {
    return (
      <label className={cn("relative inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface pl-3 pr-3 text-xs font-medium text-ink", pending && "opacity-60", className)}>
        <Languages className="size-4 text-ink-muted" aria-hidden />
        <span>{t(locale)}</span>
        <span className="sr-only">{tNav("language")}</span>
        <select value={locale} onChange={(e) => switchTo(e.target.value as Locale)} className="absolute inset-0 cursor-pointer opacity-0" aria-label={tNav("language")}>
          {routing.locales.map((l) => (
            <option key={l} value={l}>
              {t(`${l}Full`)}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <div
      role="group"
      aria-label={tNav("language")}
      className={cn("inline-flex items-center rounded-full border border-line bg-surface p-0.5 text-xs", pending && "opacity-60", className)}
    >
      {routing.locales.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => switchTo(l)}
          aria-pressed={l === locale}
          title={t(`${l}Full`)}
          className={cn(
            "rounded-full px-2.5 py-1 font-medium transition-colors duration-200",
            l === locale ? "bg-ink text-white" : "text-ink-muted hover:text-ink",
          )}
        >
          {t(l)}
        </button>
      ))}
    </div>
  );
}
