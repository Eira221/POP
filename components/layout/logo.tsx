import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * The POP LOCAL logo: the supplied "Pop" wordmark (orange with a mint smile) and a small LOCAL tag.
 * `markOnly` shows just the orange P, for the collapsed sidebar.
 */
export function Logo({ className, markOnly = false, size = "md" }: { className?: string; markOnly?: boolean; size?: "md" | "lg" }) {
  const t = useTranslations("brand");
  if (markOnly) {
    return (
      <span className={cn("inline-flex", className)}>
        <img src="/brand/pop-mark.png" alt={t("name")} className="size-8" />
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-end gap-1.5 leading-none", className)}>
      <img src="/brand/pop-wordmark.png" alt="" aria-hidden className={size === "lg" ? "h-10 w-auto" : "h-7 w-auto"} />
      <span className="mb-0.5 rounded-full bg-mint-soft px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-success">LOCAL</span>
      <span className="sr-only">{t("name")}</span>
    </span>
  );
}
