"use client";

import { useState } from "react";
import { Camera, Loader2, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { TEST_ACCOUNTS, login, safeNext } from "@/lib/demo/session";
import { toast } from "sonner";

/**
 * The two test accounts. With onPick the button fills the login form;
 * without it (signup page) one click signs straight in and lands on that side's home.
 */
export function DemoEntry({ onPick }: { onPick?: (who: "merchant" | "creator") => void }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const [busy, setBusy] = useState<"merchant" | "creator" | null>(null);

  const enter = async (who: "merchant" | "creator") => {
    if (onPick) return onPick(who);
    setBusy(who);
    const acc = TEST_ACCOUNTS[who === "creator" ? 1 : 0];
    const r = await login(acc.email, acc.password);
    if (!r.ok) {
      setBusy(null);
      toast.error(t("errors.network"));
      return;
    }
    const home = who === "creator" ? "/creator" : "/app";
    const target = safeNext(new URLSearchParams(window.location.search).get("next"), home);
    // Keep each role on its own side.
    router.replace(target.startsWith(home) ? target : home);
  };

  return (
    <div className="grid grid-cols-2 gap-2">
      {(
        [
          ["merchant", Store, t("useDemo"), t("useDemoHint")],
          ["creator", Camera, t("useDemoCreator"), t("useDemoCreatorHint")],
        ] as const
      ).map(([who, Icon, title, hint]) => (
        <button
          key={who}
          type="button"
          disabled={!!busy}
          onClick={() => enter(who)}
          className="flex items-center gap-3 rounded-control border border-dashed border-line bg-surface px-3 py-3 text-left text-sm transition-colors hover:border-sambal disabled:opacity-60"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sambal-soft text-sambal-hover">
            {busy === who && !onPick ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Icon className="size-4" aria-hidden />}
          </span>
          <span className="min-w-0">
            <span className="block font-medium leading-tight text-ink">{title}</span>
            <span className="block truncate text-xs text-ink-muted">{hint}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
