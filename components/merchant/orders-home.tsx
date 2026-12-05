"use client";

import { useSearchParams } from "next/navigation";
import { Megaphone, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { PageHeader } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { PageTabs } from "@/components/ui/form-controls";
import { OrdersTable } from "./orders-table";
import { CampaignList, TaskList } from "./activity-lists";
import { MERCHANT_STAGES, useDemo } from "@/lib/demo/store";
import type { CollabStage } from "@/types";

type View = "orders" | "campaigns" | "tasks";

/** 订单管理: the merchant's home after login (layout draft §1–2). */
export function OrdersHome() {
  const t = useTranslations("orders");
  const params = useSearchParams();
  const router = useRouter();
  const { collabs, applications, ready } = useDemo();
  const raw = params.get("view");
  const view: View = raw === "campaigns" || raw === "tasks" ? raw : "orders";
  const stage = (params.get("stage") as CollabStage | null) ?? undefined;

  const toDo = collabs.filter((c) => MERCHANT_STAGES.includes(c.stage)).length + applications.filter((a) => a.status === "pending").length;

  return (
    <div className="mx-auto max-w-content px-4 pb-16 md:px-8">
      <PageHeader
        title={t("title")}
        description={ready ? (toDo > 0 ? t.rich("todo", { n: toDo, b: (c) => <strong className="font-semibold text-sambal-hover">{c}</strong> }) : t("todoNone")) : " "}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/app/tasks/new">
                <Store />
                {t("publishTask")}
              </Link>
            </Button>
            <Button asChild>
              <Link href="/app/campaigns/new">
                <Megaphone />
                {t("createCampaign")}
              </Link>
            </Button>
          </>
        }
      />
      <PageTabs<View>
        value={view}
        onChange={(v) => router.replace(v === "orders" ? "/app" : `/app?view=${v}`, { scroll: false })}
        options={[
          { value: "orders", label: t("views.orders") },
          { value: "campaigns", label: t("views.campaigns") },
          { value: "tasks", label: t("views.tasks") },
        ]}
      />
      <div className="pt-5">
        {view === "orders" && <OrdersTable stage={stage} openId={params.get("order")} />}
        {view === "campaigns" && <CampaignList />}
        {view === "tasks" && <TaskList />}
      </div>
    </div>
  );
}
