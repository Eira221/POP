"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { DemoEntry } from "./demo-entry";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/form-controls";
import { TEST_ACCOUNTS, login, safeNext } from "@/lib/demo/session";

export function LoginForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const schema = z.object({
    email: z.string().min(1, t("errors.emailRequired")).email(t("errors.emailInvalid")),
    password: z.string().min(6, t("errors.passwordShort")),
  });
  type Values = z.infer<typeof schema>;

  const { register, handleSubmit, setValue, setError, formState } = useForm<Values>({ resolver: zodResolver(schema), mode: "onTouched" });

  const onSubmit = handleSubmit(async (v) => {
    setBusy(true);
    const r = await login(v.email, v.password);
    if (!r.ok) {
      setBusy(false);
      if (r.code === "UNKNOWN_EMAIL") return setError("email", { message: t("errors.unknownEmail") });
      if (r.code === "WRONG_PASSWORD") return setError("password", { message: t("errors.wrongPassword") });
      return setError("password", { message: r.code === "NETWORK" ? t("errors.network") : r.message });
    }
    const session = r.session;
    const creator = session.role === "creator";
    const next = new URLSearchParams(window.location.search).get("next");
    const home = creator ? "/creator" : "/app";
    const target = safeNext(next, home);
    // Don't send a creator into /app or a merchant into /creator.
    router.replace(target.startsWith(home) || (!creator && !target.startsWith("/creator")) ? target : home);
  });

  // The two test-account buttons fill the form; the person still presses 登录.
  const fill = (who: "merchant" | "creator") => {
    const acc = TEST_ACCOUNTS[who === "merchant" ? 0 : 1];
    setValue("email", acc.email, { shouldValidate: true });
    setValue("password", acc.password, { shouldValidate: true });
  };

  return (
    <div>
      <h1 className="font-display text-4xl text-ink !font-medium md:text-5xl">{t("loginTitle")}</h1>
      <p className="mt-3 text-ink-muted">{t("loginSubtitle")}</p>

      <div className="mt-8">
        <DemoEntry onPick={fill} />
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-5">
        <div>
          <Label htmlFor="email">{t("email")}</Label>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!formState.errors.email} {...register("email")} />
          <FieldError>{formState.errors.email?.message}</FieldError>
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{t("password")}</Label>
            <span className="mb-1.5 text-xs text-ink-faint">{t("forgot")}</span>
          </div>
          <Input id="password" type="password" autoComplete="current-password" aria-invalid={!!formState.errors.password} {...register("password")} />
          <FieldError>{formState.errors.password?.message}</FieldError>
        </div>
        <Button type="submit" size="lg" disabled={busy} className="mt-2">
          {busy && <Loader2 className="animate-spin" />}
          {t("loginCta")}
        </Button>
      </form>

      <p className="mt-8 text-sm text-ink-muted">
        {t("noAccount")}{" "}
        <Link href="/signup" className="font-medium text-ink underline-offset-4 hover:underline">
          {t("signupLink")}
        </Link>
      </p>
    </div>
  );
}
