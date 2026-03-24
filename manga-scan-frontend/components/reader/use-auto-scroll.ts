"use client";

import { useEffect, useRef } from "react";

/**
 * Smoothly scrolls the window at a given speed using requestAnimationFrame.
 *
 * @param speed      1–10 → 40–400 px/s
 * @param isPlaying  Whether auto-scroll is active
 *
 * IMPORTANT: uses `behavior: 'instant'` on every scrollBy call to prevent
 * the CSS `scroll-behavior: smooth` (set globally on <html>) from fighting
 * with the rAF loop. Without `instant`, each frame would queue a new native
 * smooth-scroll animation, causing 60 overlapping animations per second → scatti.
 */
export function useAutoScroll(speed: number, isPlaying: boolean) {
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  // speed 1–10 → 40–400 px/s (linear mapping)
  const pixelsPerSecond = speed * 40;

  useEffect(() => {
    if (!isPlaying) {
      // Cancel any running animation frame and reset timestamp
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTimeRef.current = null;
      return;
    }

    const scroll = (timestamp: number) => {
      // Initialize timestamp on first frame to avoid a huge first delta
      if (lastTimeRef.current === null) {
        lastTimeRef.current = timestamp;
        rafRef.current = requestAnimationFrame(scroll);
        return;
      }

      const delta = (timestamp - lastTimeRef.current) / 1000; // seconds elapsed
      lastTimeRef.current = timestamp;

      // `behavior: 'instant'` bypasses CSS scroll-behavior: smooth.
      // Without it, each scrollBy queues a CSS animation → jerky/stuttering scroll.
      window.scrollBy({ top: pixelsPerSecond * delta, behavior: "instant" });

      // Stop at bottom (5px threshold to avoid infinite tiny increments)
      const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
      if (scrollTop + clientHeight < scrollHeight - 5) {
        rafRef.current = requestAnimationFrame(scroll);
      } else {
        // Reached bottom — clean up
        rafRef.current = null;
        lastTimeRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(scroll);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTimeRef.current = null;
    };
  }, [isPlaying, pixelsPerSecond]);
}
