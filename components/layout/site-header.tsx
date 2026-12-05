"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Logo } from "./logo";
import { LanguageSwitcher } from "./language-switcher";
import { cn, EASE } from "@/lib/utils";

const NAV = [
  { href: "/#how", key: "howItWorks" },
  { href: "/#creators", key: "creators" },
  { href: "/#story", key: "caseStudies" },
  { href: "/signup", key: "forCreators" },
] as const;

export function SiteHeader() {
  const t = useTranslations("nav");
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color] duration-normal ease-out",
        scrolled && !open ? "border-line bg-canvas" : "border-transparent bg-transparent",
      )}
    >
      <div className="container flex h-16 items-center justify-between md:h-[72px]">
        <Link href="/" aria-label={t("home")} className="rounded-sm">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
          {NAV.map((item) => (
            <Link key={item.key} href={item.href} className="text-sm text-ink-muted transition-colors duration-200 hover:text-ink">
              {t(item.key)}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-5 md:flex">
          <LanguageSwitcher />
          <Link href="/login" className="text-sm text-ink transition-colors hover:text-sambal">
            {t("login")}
          </Link>
          <Button asChild size="sm" className="h-9 px-4">
            <Link href="/signup">{t("getStarted")}</Link>
          </Button>
        </div>

        <button
          type="button"
          className="-mr-2 inline-flex size-10 items-center justify-center rounded-control text-ink md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? t("closeMenu") : t("openMenu")}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.25, ease: EASE }}
            className="fixed inset-x-0 bottom-0 top-16 z-40 flex flex-col bg-canvas px-5 pb-8 pt-6 md:hidden"
          >
            <nav className="flex flex-col" aria-label="Mobile">
              {NAV.map((item, i) => (
                <motion.div
                  key={item.key}
                  initial={{ opacity: 0, y: reduce ? 0 : 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: EASE, delay: reduce ? 0 : 0.04 * i }}
                >
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="block border-b border-line py-4 font-display text-[32px] leading-tight text-ink"
                  >
                    {t(item.key)}
                  </Link>
                </motion.div>
              ))}
            </nav>
            <div className="mt-auto flex flex-col gap-3">
              <LanguageSwitcher className="self-start" />
              <Button asChild variant="outline" size="lg">
                <Link href="/login" onClick={() => setOpen(false)}>{t("login")}</Link>
              </Button>
              <Button asChild size="lg">
                <Link href="/signup" onClick={() => setOpen(false)}>{t("getStarted")}</Link>
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
