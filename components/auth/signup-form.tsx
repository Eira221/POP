"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Camera, Loader2, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/form-controls";
import { safeNext, signup, type Role } from "@/lib/demo/session";
import { cn, EASE } from "@/lib/utils";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { DemoEntry } from "./demo-entry";

export function SignupForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [role, setRole] = useState<Role | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);
  const reduce = useReducedMotion();

  const schema = z.object({
    name: z.string().min(1, t("errors.required")),
    org: z.string().min(1, t("errors.required")),
    email: z.string().min(1, t("errors.emailRequired")).email(t("errors.emailInvalid")),
    password: z.string().min(6, t("errors.passwordShort")),
  });
  type Values = z.infer<typeof schema>;
  const { register, handleSubmit, formState, setError } = useForm<Values>({ resolver: zodResolver(schema), mode: "onTouched" });

  const onSubmit = handleSubmit(async (v) => {
    if (!role) return;
    setBusy(true);
    // Demo mode: the server opens a new creator account on Mia's data and a new store account on the demo store.
    const r = await signup({ role, name: v.name, email: v.email, password: v.password, storeName: role === "merchant" ? v.org : undefined });
    if (!r.ok) {
      setBusy(false);
      if (r.code === "EMAIL_TAKEN") return setError("email", { message: t("errors.emailTaken") });
      return setError("password", { message: r.code === "NETWORK" ? t("errors.network") : r.message });
    }
    if (role === "creator") router.replace("/creator");
    else router.replace(safeNext(new URLSearchParams(window.location.search).get("next")));
  });

  const roles: { value: Role; icon: React.ReactNode }[] = [
    { value: "merchant", icon: <Store className="size-5" /> },
    { value: "creator", icon: <Camera className="size-5" /> },
  ];

  return (
    <div>
      {/* Two-step progress, as in Sojet's registration: the bar fills as you go. */}
      <div className="mb-5 flex items-center gap-3">
        <p className="shrink-0 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-faint">{t("stepOf", { step, total: 2 })}</p>
        <div className="grid flex-1 grid-cols-2 gap-1.5" aria-hidden>
          {[1, 2].map((n) => (
            <span key={n} className="h-1 overflow-hidden rounded-full bg-surface-2">
              <motion.span className="block h-full origin-left rounded-full bg-sambal" initial={false} animate={{ scaleX: step >= n ? 1 : 0 }} transition={{ duration: 0.4, ease: EASE }} />
            </span>
          ))}
        </div>
      </div>
      <h1 className="font-display text-4xl text-ink !font-medium md:text-5xl">{step === 1 ? t("signupTitle") : t(`signupTitle_${role}`)}</h1>
      <p className="mt-3 text-ink-muted">{step === 1 ? t("signupSubtitle") : t(`signupSubtitle_${role}`)}</p>

      <AnimatePresence mode="wait" initial={false}>
      {step === 1 ? (
        <motion.div key="s1" initial={reduce ? false : { opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? undefined : { opacity: 0, x: -12 }} transition={{ duration: 0.25, ease: EASE }} className="mt-8 flex flex-col gap-3">
          <div role="radiogroup" aria-label={t("chooseRole")} className="flex flex-col gap-3">
            {roles.map((r) => (
              <button
                key={r.value}
                type="button"
                role="radio"
                aria-checked={role === r.value}
                onClick={() => setRole(r.value)}
                className={cn(
                  "flex items-start gap-4 rounded-card border bg-surface p-5 text-left transition-[border-color,box-shadow,transform] duration-fast hover:-translate-y-px",
                  role === r.value ? "border-sambal ring-2 ring-sambal/15" : "border-line hover:border-ink-faint",
                )}
              >
                <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", role === r.value ? "bg-sambal text-white" : "bg-surface-2 text-ink")}>
                  {r.icon}
                </span>
                <span>
                  <span className="block font-medium text-ink">{t(`role_${r.value}`)}</span>
                  <span className="mt-1 block text-sm text-ink-muted">{t(`role_${r.value}_desc`)}</span>
                </span>
              </button>
            ))}
          </div>
          <Button size="lg" className="mt-4" disabled={!role} onClick={() => setStep(2)}>
            {t("continue")}
          </Button>
          <div className="mt-6 border-t border-line pt-5">
            <p className="mb-3 text-sm text-ink-muted">{t("justLooking")}</p>
            <DemoEntry />
          </div>
        </motion.div>
      ) : (
        <motion.form key="s2" initial={reduce ? false : { opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? undefined : { opacity: 0, x: 12 }} transition={{ duration: 0.25, ease: EASE }} onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-5">
          <div>
            <Label htmlFor="org">{role === "merchant" ? t("storeName") : t("handle")}</Label>
            <Input id="org" aria-invalid={!!formState.errors.org} placeholder={role === "merchant" ? "Sudut Kopi" : "@yourname"} {...register("org")} />
            <FieldError>{formState.errors.org?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="name">{t("yourName")}</Label>
            <Input id="name" autoComplete="name" aria-invalid={!!formState.errors.name} {...register("name")} />
            <FieldError>{formState.errors.name?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="email">{t("email")}</Label>
            <Input id="email" type="email" autoComplete="email" aria-invalid={!!formState.errors.email} {...register("email")} />
            <FieldError>{formState.errors.email?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="password">{t("password")}</Label>
            <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!formState.errors.password} {...register("password")} />
            <FieldError>{formState.errors.password?.message}</FieldError>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <Button type="button" variant="ghost" onClick={() => setStep(1)}>
              <ArrowLeft />
              {t("back")}
            </Button>
            <Button type="submit" size="lg" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {t("signupCta")}
            </Button>
          </div>
        </motion.form>
      )}
      </AnimatePresence>

      <p className="mt-8 text-sm text-ink-muted">
        {t("haveAccount")}{" "}
        <Link href="/login" className="font-medium text-ink underline-offset-4 hover:underline">
          {t("loginLink")}
        </Link>
      </p>
    </div>
  );
}
