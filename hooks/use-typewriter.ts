"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

/**
 * Types each example out, holds it, deletes it, then moves to the next one.
 * With reduced motion it simply shows each example in full and rotates slowly.
 */
export function useTypewriter(examples: string[], { paused = false, typeMs = 38, deleteMs = 16, holdMs = 2200 } = {}) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<"typing" | "holding" | "deleting">("typing");

  useEffect(() => {
    if (paused || examples.length === 0) return;
    const full = examples[index % examples.length];

    if (reduce) {
      setText(full);
      const id = setTimeout(() => setIndex((i) => (i + 1) % examples.length), holdMs * 2);
      return () => clearTimeout(id);
    }

    let id: ReturnType<typeof setTimeout>;
    if (phase === "typing") {
      if (text.length < full.length) {
        // Array.from keeps multi-byte characters (Chinese) intact.
        const chars = Array.from(full);
        id = setTimeout(() => setText(chars.slice(0, Array.from(text).length + 1).join("")), typeMs);
      } else {
        id = setTimeout(() => setPhase("holding"), 0);
      }
    } else if (phase === "holding") {
      id = setTimeout(() => setPhase("deleting"), holdMs);
    } else {
      if (text.length > 0) {
        const chars = Array.from(text);
        id = setTimeout(() => setText(chars.slice(0, -1).join("")), deleteMs);
      } else {
        id = setTimeout(() => {
          setIndex((i) => (i + 1) % examples.length);
          setPhase("typing");
        }, 250);
      }
    }
    return () => clearTimeout(id);
  }, [text, phase, index, paused, examples, reduce, typeMs, deleteMs, holdMs]);

  // Reset when the language (and so the examples) change.
  useEffect(() => {
    setText("");
    setIndex(0);
    setPhase("typing");
  }, [examples]);

  return { text, index: index % Math.max(examples.length, 1), current: examples[index % Math.max(examples.length, 1)] ?? "" };
}
