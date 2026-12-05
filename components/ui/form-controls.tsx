"use client";

import * as React from "react";
import { AlertCircle, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-[13px] font-medium text-ink", className)} {...props} />;
}

export function FieldHint({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("mt-1.5 text-xs text-ink-muted", className)} {...props} />;
}

export function FieldError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-danger"><AlertCircle className="size-3.5 shrink-0" aria-hidden />{children}</p>;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "block min-h-[88px] w-full rounded-control border border-line bg-surface px-3.5 py-2.5 text-[15px] leading-6 text-ink transition-colors placeholder:text-ink-faint hover:border-ink-faint focus-visible:border-sambal aria-[invalid=true]:border-danger",
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = "Textarea";

/** Native select with the POP look; native keeps keyboard and mobile behaviour right. */
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { wrapperClassName?: string }>(
  ({ className, wrapperClassName, children, ...props }, ref) => (
    <div className={cn("relative", wrapperClassName)}>
      <select
        ref={ref}
        className={cn(
          "h-10 w-full appearance-none rounded-control border border-line bg-surface pl-3.5 pr-9 text-sm text-ink transition-colors hover:border-ink-faint focus-visible:border-sambal",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
    </div>
  ),
);
Select.displayName = "Select";

/** Toggleable chip, used for multi-select filters. */
export function ToggleChip({
  selected,
  onClick,
  children,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] transition-colors duration-fast",
        selected ? "border-kopi bg-kopi text-white" : "border-line bg-surface text-ink-muted hover:border-ink-faint hover:text-ink",
        className,
      )}
    >
      {selected && <Check className="size-3.5" aria-hidden />}
      {children}
    </button>
  );
}

/** Segmented tabs (role="tablist"). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; count?: number }[];
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div role="tablist" className={cn("inline-flex rounded-full border border-line bg-surface p-1", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-colors duration-fast",
            size === "sm" ? "px-3 py-1 text-xs" : "px-4 py-1.5 text-sm",
            o.value === value ? "bg-kopi text-white" : "text-ink-muted hover:text-ink",
          )}
        >
          {o.label}
          {o.count !== undefined && (
            <span className={cn("rounded-full px-1.5 font-mono text-[11px] tabular-nums", o.value === value ? "bg-white/20" : "bg-surface-2")}>{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Underline tabs for page sections. */
export function PageTabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; count?: number }[];
}) {
  return (
    <div role="tablist" className="no-scrollbar flex gap-6 overflow-x-auto border-b border-line">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "-mb-px inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap border-b-2 pb-3 text-sm font-medium transition-colors duration-fast",
            o.value === value ? "border-kopi text-ink" : "border-transparent text-ink-muted hover:text-ink",
          )}
        >
          {o.label}
          {o.count !== undefined && o.count > 0 && (
            <span className="rounded-full bg-sambal-soft px-1.5 font-mono text-[11px] tabular-nums text-sambal-hover">{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative inline-flex h-6 w-10 shrink-0 rounded-full transition-colors", checked ? "bg-sambal" : "bg-line")}
    >
      <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform", checked ? "translate-x-[18px]" : "translate-x-0.5")} />
    </button>
  );
}
