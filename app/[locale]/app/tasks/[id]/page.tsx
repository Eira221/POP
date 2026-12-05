import { Suspense } from "react";
import { ActivityDetail } from "@/components/merchant/activity-detail";

export default function ActivityPage({ params: { id } }: { params: { id: string } }) {
  return (
    <Suspense>
      <ActivityDetail id={id} />
    </Suspense>
  );
}
