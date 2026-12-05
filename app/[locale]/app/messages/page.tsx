import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { MerchantMessages } from "@/components/merchant/messages";

export default function Page({ params }: { params: { locale: string } }) {
  setRequestLocale(params.locale);
  return (
    <Suspense>
      <MerchantMessages />
    </Suspense>
  );
}
