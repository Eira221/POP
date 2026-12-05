import { setRequestLocale } from "next-intl/server";
import { EditProfile } from "@/components/creator/me";

export default function Page({ params }: { params: { locale: string; id?: string; store?: string } }) {
  setRequestLocale(params.locale);
  return <EditProfile />;
}
