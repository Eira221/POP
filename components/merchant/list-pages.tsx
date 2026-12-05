"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { PageHeader } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { CampaignList, TaskList } from "./activity-lists";

/** 营销计划: campaign list plus 创建营销计划. */
export function CampaignsPage() {
  const t = useTranslations("lists");
  return (
    <div className="mx-auto max-w-content px-4 pb-16 md:px-8">
      <PageHeader
        title={t("campaignsTitle")}
        description={t("campaignsSubtitle")}
        actions={
          <Button asChild>
            <Link href="/app/campaigns/new">
              <Plus />
              {t("createCampaignLong")}
            </Link>
          </Button>
        }
      />
      <CampaignList />
    </div>
  );
}

/** 任务广场 (merchant side): my tasks plus 发布任务. */
export function TasksPage() {
  const t = useTranslations("lists");
  return (
    <div className="mx-auto max-w-content px-4 pb-16 md:px-8">
      <PageHeader
        crumbs={[{ label: t("taskSquare") }]}
        title={t("myTasks")}
        description={t("tasksSubtitle")}
        actions={
          <Button asChild>
            <Link href="/app/tasks/new">
              <Plus />
              {t("publishTask")}
            </Link>
          </Button>
        }
      />
      <TaskList />
    </div>
  );
}
