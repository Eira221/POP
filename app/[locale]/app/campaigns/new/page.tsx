import { Suspense } from "react";
import { CampaignWizard } from "@/components/merchant/campaign-wizard";

export default function NewCampaignPage() {
  return (
    <Suspense>
      <CampaignWizard />
    </Suspense>
  );
}
