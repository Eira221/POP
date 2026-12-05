"use client";

import { Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/demo/session";

/** The creator side is a separate mobile web app, designed in a later round. */
export function CreatorPlaceholder() {
  const t = useTranslations("auth");
  const router = useRouter();
  return (
    <main className="container flex min-h-[100svh] flex-col py-6">
      <Link href="/" className="self-start">
        <Logo />
      </Link>
      <div className="mx-auto my-auto max-w-[460px] py-16 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-sambal-soft text-sambal-hover">
          <Smartphone className="size-5" aria-hidden />
        </span>
        <h1 className="mt-6 font-display text-4xl text-ink">{t("creatorSoonTitle")}</h1>
        <p className="mt-3 text-ink-muted">{t("creatorSoonBody")}</p>
        <Button
          variant="outline"
          className="mt-8"
          onClick={() => {
            signOut();
            router.replace("/login");
          }}
        >
          {t("switchAccount")}
        </Button>
      </div>
    </main>
  );
}
