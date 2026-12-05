import { setRequestLocale } from "next-intl/server";
import { CreatorHome } from "@/components/creator/home";

export default function Page({ params }: { params: { locale: string; id?: string; store?: string } }) {
  setRequestLocale(params.locale);
  return <CreatorHome />;
}
