import { Suspense } from "react";
import { OrdersHome } from "@/components/merchant/orders-home";

export default function OrdersPage() {
  return (
    <Suspense>
      <OrdersHome />
    </Suspense>
  );
}
