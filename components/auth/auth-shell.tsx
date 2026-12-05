import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { Logo } from "@/components/layout/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { AuthShowcase } from "./auth-showcase";
import { FadeUp } from "./fade-up";

/**
 * Two-column auth layout (优化2, after sojet.com.au): the form on a quiet light column, and a light
 * stage on the right (优化3) where phones cycle through posts from the creator library.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("auth");
  return (
    <div className="grid min-h-[100svh] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-5 py-6 md:px-12 md:py-8">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label={t("backHome")}>
            <Logo />
          </Link>
          <LanguageSwitcher />
        </div>
        <FadeUp className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-12">{children}</FadeUp>
        <p className="text-xs text-ink-faint">{t("demoNotice")}</p>
      </div>
      <div className="sticky top-0 hidden h-[100svh] lg:block">
        <AuthShowcase />
      </div>
    </div>
  );
}
