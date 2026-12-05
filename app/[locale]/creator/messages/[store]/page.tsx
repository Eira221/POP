import { setRequestLocale } from "next-intl/server";
import { CreatorThread } from "@/components/creator/messages";

export default function Page({ params }: { params: { locale: string; id?: string; store?: string } }) {
  setRequestLocale(params.locale);
  return <CreatorThread storeId={params.store!} />;
}
