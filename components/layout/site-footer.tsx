import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { Logo } from "./logo";
import { LanguageSwitcher } from "./language-switcher";

export function SiteFooter() {
  const t = useTranslations("footer");

  const columns = [
    {
      title: t("product"),
      links: [
        { href: "/#how", label: t("howItWorks") },
        { href: "/#story", label: t("caseStudies") },
        { href: "/#faq", label: t("pricing") },
      ],
    },
    {
      title: t("creators"),
      links: [
        { href: "/#creators", label: t("browseCreators") },
        { href: "/signup", label: t("joinAsCreator") },
        { href: "/login", label: t("creatorLogin") },
      ],
    },
    {
      title: t("company"),
      links: [
        { href: "/#about", label: t("about") },
        { href: "/#contact", label: t("contact") },
        { href: "/#privacy", label: t("privacy") },
      ],
    },
  ];

  return (
    <footer className="border-t border-line">
      <div className="container grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)] md:py-20">
        <div className="flex flex-col gap-4">
          <Logo />
          <p className="max-w-[260px] text-sm text-ink-muted">{t("tagline")}</p>
          <p className="text-xs text-ink-faint">{t("cities")}</p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <h2 className="mb-4 text-xs font-medium uppercase tracking-[0.12em] text-ink-faint">{col.title}</h2>
            <ul className="flex flex-col gap-3">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="text-sm text-ink-muted transition-colors hover:text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="container flex flex-col-reverse items-start justify-between gap-4 border-t border-line py-6 text-xs text-ink-faint sm:flex-row sm:items-center">
        <p>{t("rights", { year: 2026 })}</p>
        <LanguageSwitcher />
      </div>
    </footer>
  );
}
