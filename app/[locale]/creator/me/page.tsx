import { setRequestLocale } from "next-intl/server";
import { Me } from "@/components/creator/me";

export default function Page({ params }: { params: { locale: string; id?: string; store?: string } }) {
  setRequestLocale(params.locale);
  return <Me />;
}
