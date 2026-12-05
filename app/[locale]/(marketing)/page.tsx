import { setRequestLocale } from "next-intl/server";
import { Hero } from "@/components/marketing/hero";

export default function HomePage({ params: { locale } }: { params: { locale: string } }) {
  setRequestLocale(locale);
  return <Hero />;
}
