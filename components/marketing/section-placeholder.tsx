import { useTranslations } from "next-intl";

/** Temporary stand-in for homepage sections that come in later rounds. */
export function SectionPlaceholder({ id, section }: { id: string; section: "how" | "creators" | "madeFor" | "story" | "faq" | "closing" }) {
  const t = useTranslations("home");
  return (
    <section id={id} className="container scroll-mt-24 py-10 md:py-14">
      <div className="flex items-center justify-between rounded-card border border-dashed border-line px-6 py-10 md:px-10">
        <h2 className="font-display text-2xl text-ink-muted md:text-3xl">{t(`sections.${section}`)}</h2>
        <span className="text-xs text-ink-faint">{t("placeholder")}</span>
      </div>
    </section>
  );
}
