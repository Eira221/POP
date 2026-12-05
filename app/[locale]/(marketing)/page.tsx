import { setRequestLocale } from "next-intl/server";
import { Hero } from "@/components/marketing/hero";
import { SectionPlaceholder } from "@/components/marketing/section-placeholder";

export default function HomePage({ params: { locale } }: { params: { locale: string } }) {
  setRequestLocale(locale);

  return (
    <>
      <Hero />
      {/* Built in round three (SPEC 5.1 ②–⑦) */}
      <div className="pb-24">
        <SectionPlaceholder id="how" section="how" />
        <SectionPlaceholder id="creators" section="creators" />
        <SectionPlaceholder id="made-for" section="madeFor" />
        <SectionPlaceholder id="story" section="story" />
        <SectionPlaceholder id="faq" section="faq" />
        <SectionPlaceholder id="closing" section="closing" />
      </div>
    </>
  );
}
