/**
 * Animation helpers.
 *
 * This module used to wrap framer-motion. It no longer does, on purpose:
 * framer drives every animation from a requestAnimationFrame loop, which in a
 * FiveM NUI means a 60fps JavaScript loop inside a CEF process that shares a
 * core with the game — the UI was measurably burning frames for seconds after
 * every open. Worse, the list stagger was per-item (0.04s each), so a
 * 150-vehicle category animated for six full seconds before settling.
 *
 * Everything here is now plain CSS keyframes (see tailwind.config.js), which
 * the compositor runs without touching the main thread. `useCountUp` is the
 * only rAF left and it stops the moment it reaches its target.
 */
import { useEffect, useRef, useState } from 'react';

/**
 * Staggered entrance delay for list items, in milliseconds.
 *
 * Capped deliberately: the delay must not scale with list length or a big
 * catalog spends seconds animating. Past `MAX_STAGGERED` items everything
 * shares the final delay, so a 12-item list and a 400-item list both finish
 * their entrance in the same ~300ms.
 */
const MAX_STAGGERED = 12;
const STEP_MS = 25;

export function staggerDelay(index: number): string {
  return `${Math.min(index, MAX_STAGGERED) * STEP_MS}ms`;
}

/** Smoothly counts a number up from its previous value (easeOutCubic). */
export function useCountUp(target = 0, duration = 800): number {
  const numeric = typeof target === 'number' ? target : Number(target);
  const isNum = !Number.isNaN(numeric);
  const [value, setValue] = useState(isNum ? numeric : 0);
  const fromRef = useRef(isNum ? numeric : 0);

  useEffect(() => {
    if (!isNum) return;
    const from = fromRef.current;
    const to = numeric;
    if (from === to) { setValue(to); return; }

    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + (to - from) * eased));
      if (t < 1) raf = requestAnimationFrame(step);
      else fromRef.current = to;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [numeric, isNum, duration]);

  return isNum ? value : (target as unknown as number);
}
