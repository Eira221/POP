import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

// Tokens come from DESIGN.md (the source of truth) via CSS variables in app/globals.css.
const v = (name: string) => `oklch(var(--${name}) / <alpha-value>)`;
const raw = (name: string) => `var(--${name})`;

const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1.25rem", md: "2rem" },
      screens: { "2xl": "1200px" },
    },
    extend: {
      maxWidth: { content: "1200px" },
      colors: {
        canvas: v("bg"),
        surface: { DEFAULT: v("surface"), 2: v("surface-2") },
        ink: { DEFAULT: v("fg"), muted: v("muted"), faint: v("faint") },
        line: v("border"),
        kopi: { DEFAULT: v("kopi"), hover: v("kopi-hover"), muted: v("on-kopi-muted") },
        sambal: { DEFAULT: v("accent"), hover: v("accent-hover"), soft: v("accent-soft") },
        pop: v("pop"),
        mint: { DEFAULT: v("mint"), soft: v("mint-soft") },
        night: v("night"),
        success: { DEFAULT: v("success"), soft: v("success-soft") },
        warning: { DEFAULT: v("warning"), text: v("warning-text") },
        danger: v("error"),

        // shadcn/ui semantic names, mapped onto the same tokens
        border: v("border"),
        input: v("border"),
        ring: v("accent"),
        background: v("bg"),
        foreground: v("fg"),
        primary: { DEFAULT: v("accent"), foreground: v("accent-fg") },
        secondary: { DEFAULT: v("surface-2"), foreground: v("fg") },
        destructive: { DEFAULT: v("error"), foreground: v("accent-fg") },
        muted: { DEFAULT: v("surface-2"), foreground: v("muted") },
        popover: { DEFAULT: v("surface"), foreground: v("fg") },
        card: { DEFAULT: v("surface"), foreground: v("fg") },
      },
      fontFamily: {
        display: ["var(--font-jakarta)", "var(--font-noto-sans-sc)", "system-ui", "sans-serif"],
        sans: ["var(--font-jakarta)", "var(--font-noto-sans-sc)", "system-ui", "sans-serif"],
        // Figures and receipt lines: same family, tabular numerals (see globals.css).
        mono: ["var(--font-jakarta)", "var(--font-noto-sans-sc)", "system-ui", "sans-serif"],
      },
      fontSize: {
        display: ["clamp(2.5rem, 6vw, 4.25rem)", { lineHeight: "1.05", letterSpacing: "-0.03em" }],
        h1: ["2.0625rem", { lineHeight: "1.15", letterSpacing: "-0.01em" }],
        h2: ["1.4375rem", { lineHeight: "1.25" }],
        h3: ["1.1875rem", { lineHeight: "1.35" }],
        small: ["0.8125rem", { lineHeight: "1.5" }],
      },
      borderRadius: {
        card: "16px",
        control: "10px",
        lg: "12px",
        md: "10px",
        sm: "6px",
      },
      boxShadow: {
        float: raw("shadow-float"),
        paper: raw("shadow-paper"),
      },
      transitionTimingFunction: {
        pop: raw("ease-out"),
        out: raw("ease-out"),
        sheet: raw("ease-sheet"),
      },
      transitionDuration: {
        fast: "160ms",
        normal: "220ms",
        slow: "320ms",
      },
      keyframes: {
        // Auth showcase: the strip of library creators drifts left, one full set per loop.
        marquee: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
        // Typing caret in the homepage order input.
        caret: { "0%, 49%": { opacity: "1" }, "50%, 100%": { opacity: "0" } },
      },
      animation: {
        marquee: "marquee 60s linear infinite",
        "accordion-down": "accordion-down 0.22s var(--ease-out)",
        "accordion-up": "accordion-up 0.22s var(--ease-out)",
        caret: "caret 1s steps(1) infinite",
      },
    },
  },
  plugins: [animate],
};

export default config;
