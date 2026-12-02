"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Smoothly interpolates numeric values (e.g. centavos or counts) when `target` changes.
 * Renders `target` immediately on first mount to avoid hydration mismatches or load jumps.
 */
export function useAnimatedNumber(target, duration = 360) {
  const safeTarget = Number.isFinite(target) ? target : 0;
  const [display, setDisplay] = useState(safeTarget);
  const currentRef = useRef(safeTarget);

  useEffect(() => {
    const from = currentRef.current;
    const to = safeTarget;
    if (from === to) return;

    if (
      typeof window === "undefined" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ) {
      currentRef.current = to;
      setDisplay(to);
      return;
    }

    let rafId = 0;
    const start = performance.now();

    function tick(now) {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // easeOutQuart
      const eased = 1 - Math.pow(1 - t, 4);
      const next = Math.round(from + (to - from) * eased);
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = to;
        setDisplay(to);
      }
    }

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [safeTarget, duration]);

  return display;
}
