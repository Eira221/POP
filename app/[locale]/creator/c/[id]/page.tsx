import { setRequestLocale } from "next-intl/server";
import { CollabDetail } from "@/components/creator/collab-detail";

export default function Page({ params }: { params: { locale: string; id?: string; store?: string } }) {
  setRequestLocale(params.locale);
  return <CollabDetail id={params.id!} />;
}
