import { setRequestLocale } from "next-intl/server";
import { OpportunityDetail } from "@/components/creator/opportunities";

export default function Page({ params }: { params: { locale: string; id?: string; store?: string } }) {
  setRequestLocale(params.locale);
  return <OpportunityDetail id={params.id!} />;
}
