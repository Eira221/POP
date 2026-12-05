import { redirect } from "@/i18n/routing";

// The homepage demo links here; the real flow is the campaign wizard.
export default function NewBriefRedirect({
  params: { locale },
  searchParams,
}: {
  params: { locale: string };
  searchParams: { q?: string };
}) {
  const q = typeof searchParams.q === "string" ? searchParams.q : "";
  redirect({ href: q ? `/app/campaigns/new?q=${encodeURIComponent(q)}` : "/app/campaigns/new", locale });
}
