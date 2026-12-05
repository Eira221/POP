import { setRequestLocale } from "next-intl/server";
import { Earnings } from "@/components/creator/earnings";

export default function Page({ params }: { params: { locale: string; id?: string; store?: string } }) {
  setRequestLocale(params.locale);
  return <Earnings />;
}
