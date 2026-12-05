"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { useTypewriter } from "@/hooks/use-typewriter";
import { cn } from "@/lib/utils";

export interface AIInputHandle {
  focus: () => void;
  clear: () => void;
}

interface AIInputProps {
  /** Example requests typed out as an animated placeholder. */
  examples: string[];
  /** Called with the text, or with the example on screen when the box is empty. */
  onSubmit: (text: string) => void;
  label: string;
  submitLabel: string;
  busy?: boolean;
  defaultValue?: string;
  className?: string;
}

/**
 * The large "order chit" input: a bordered box like a kopitiam order pad.
 * Enter submits, Shift+Enter adds a new line.
 */
export const AIInput = forwardRef<AIInputHandle, AIInputProps>(function AIInput(
  { examples, onSubmit, label, submitLabel, busy = false, defaultValue = "", className },
  ref,
) {
  const [value, setValue] = useState(defaultValue);
  const [focused, setFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { text: typed, current } = useTypewriter(examples, { paused: value.length > 0 });

  useImperativeHandle(ref, () => ({
    focus: () => textareaRef.current?.focus(),
    clear: () => setValue(""),
  }));

  // Auto-grow up to ~4 lines.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    // While empty, the animated placeholder sets the height instead.
    if (!value) {
      el.style.height = "";
      return;
    }
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [value]);

  const submit = () => {
    if (busy) return;
    const text = value.trim() || current;
    if (!text) return;
    if (!value.trim()) setValue(text);
    onSubmit(text);
  };

  return (
    <div className={cn("relative", className)}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className={cn("relative flex items-end gap-3 rounded-control border-2 bg-surface p-2 pl-4 transition-colors duration-fast md:p-2.5 md:pl-5", focused ? "border-sambal" : "border-kopi")}
      >
        <div className="relative min-h-[48px] flex-1 py-3 text-left">
          {value.length === 0 && (
            <div aria-hidden className="pointer-events-none min-h-6 text-[15px] leading-6 text-ink-faint md:min-h-7 md:text-[17px] md:leading-7">
              {typed}
              <span className="ml-px inline-block h-[1.1em] w-px translate-y-[3px] animate-caret bg-ink-faint" />
            </div>
          )}
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            aria-label={label}
            placeholder=""
            disabled={busy}
            onChange={(e) => setValue(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            spellCheck={false}
            className={cn(
              "block w-full resize-none bg-transparent text-[15px] leading-6 text-ink outline-none placeholder:text-transparent focus-visible:shadow-none disabled:opacity-70 md:text-[17px] md:leading-7",
              value.length === 0 ? "absolute inset-0 h-full py-3" : "relative",
            )}
          />
        </div>
        <button
          type="submit"
          aria-label={submitLabel}
          disabled={busy}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-control bg-sambal px-4 text-sm font-semibold text-white transition-colors duration-fast hover:bg-sambal-hover active:translate-y-px disabled:opacity-60 md:h-12 md:px-5"
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : <ArrowRight className="size-5" strokeWidth={1.75} />}
          <span className="hidden sm:inline">{submitLabel}</span>
        </button>
      </form>
    </div>
  );
});
