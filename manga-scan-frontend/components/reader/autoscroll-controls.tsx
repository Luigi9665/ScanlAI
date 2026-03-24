"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Play, Pause, Gauge, X } from "lucide-react";

interface AutoScrollControlsProps {
  speed: number;
  isPlaying: boolean;
  onSpeedChange: (speed: number) => void;
  onTogglePlay: () => void;
  /** If true, renders a compact FAB for mobile instead of the full bar */
  isMobile?: boolean;
}

export default function AutoScrollControls({ speed, isPlaying, onSpeedChange, onTogglePlay, isMobile = false }: AutoScrollControlsProps) {
  const [visible, setVisible] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastScrollY = useRef<number | null>(null);

  const clearHideTimer = () => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  };

  const scheduleHide = useCallback(
    (immediate = false) => {
      if (dismissed) return;
      clearHideTimer();
      const delay = immediate ? 0 : isPlaying ? 1000 : 3000;
      hideTimer.current = setTimeout(() => setVisible(false), delay);
    },
    [dismissed, isPlaying],
  );

  const showFab = useCallback(() => {
    if (dismissed) return;
    setVisible(true);
    scheduleHide(false);
  }, [dismissed, scheduleHide]);

  /* Desktop: show on mouse move (come prima, ma init asincrona) */
  useEffect(() => {
    if (isMobile) return;

    const onMouseMove = () => {
      setVisible(true);
      scheduleHide(false);
    };

    window.addEventListener("mousemove", onMouseMove);

    // prima apparizione in modo asincrono
    initTimer.current = setTimeout(() => {
      showFab();
    }, 0);

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      clearHideTimer();
      if (initTimer.current) clearTimeout(initTimer.current);
    };
  }, [isMobile, showFab, scheduleHide]);

  /* Mobile: scroll nasconde, tap fa riapparire */
  useEffect(() => {
    if (!isMobile) return;
    if (dismissed) return;

    const onScroll = () => {
      const y = window.scrollY;
      if (lastScrollY.current === null) {
        lastScrollY.current = y;
        return;
      }
      const dy = Math.abs(y - lastScrollY.current);
      lastScrollY.current = y;
      if (dy > 5) {
        clearHideTimer();
        setVisible(false);
      }
    };

    const onClick = () => {
      showFab();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("click", onClick);

    // prima apparizione all’ingresso nel capitolo (asincrona)
    initTimer.current = setTimeout(() => {
      showFab();
    }, 0);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("click", onClick);
      clearHideTimer();
      if (initTimer.current) clearTimeout(initTimer.current);
    };
  }, [isMobile, dismissed, showFab]);

  /* Se cambia isPlaying mentre il FAB è visibile, aggiorna il timer (asincrono) */
  useEffect(() => {
    if (!isMobile) return;
    if (!visible) return;
    initTimer.current = setTimeout(() => {
      scheduleHide(false);
    }, 0);
    return () => {
      if (initTimer.current) clearTimeout(initTimer.current);
    };
  }, [isMobile, isPlaying, visible, scheduleHide]);

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissed(true);
    setVisible(false);
    clearHideTimer();
    if (isPlaying) onTogglePlay();
  };

  if (dismissed) return null;

  /* ──────── MOBILE FAB ──────── */
  if (isMobile) {
    return (
      <div
        className={`fixed bottom-6 right-4 z-50 transition-all duration-300 ${
          visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
        }`}
      >
        {isPlaying && (
          <div className="mb-3 flex items-center gap-2 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/50 rounded-2xl px-4 py-2.5 shadow-2xl shadow-black/60">
            <Gauge className="w-4 h-4 text-zinc-500 flex-shrink-0" aria-hidden="true" />
            <input
              type="range"
              min={1}
              max={10}
              value={speed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              aria-label={`Velocità scroll: ${speed}`}
              className="w-28 h-1.5 accent-orange-500 cursor-pointer"
            />
            <span className="text-xs text-orange-400 font-bold w-4 text-right">{speed}</span>
          </div>
        )}

        <div className="flex items-center gap-2 justify-end">
          <button
            onClick={handleDismiss}
            aria-label="Chiudi scroll automatico"
            className="w-10 h-10 flex items-center justify-center rounded-full bg-zinc-900/95 border border-zinc-700/50 text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors shadow-lg shadow-black/40 backdrop-blur-xl"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pausa scroll automatico" : "Avvia scroll automatico"}
            className={`w-14 h-14 flex items-center justify-center rounded-full shadow-2xl transition-all duration-200 active:scale-95 ${
              isPlaying
                ? "bg-orange-500 hover:bg-orange-400 text-black shadow-orange-500/40"
                : "bg-zinc-900 border border-zinc-700 text-white hover:bg-zinc-800 shadow-black/60 backdrop-blur-xl"
            }`}
          >
            {isPlaying ? (
              <Pause className="w-6 h-6" fill="currentColor" aria-hidden="true" />
            ) : (
              <Play className="w-6 h-6 translate-x-0.5" fill="currentColor" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    );
  }

  /* ──────── DESKTOP BAR ──────── */
  return (
    <div
      className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 transition-all duration-500 ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
      }`}
    >
      <div className="flex items-center gap-4 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/50 rounded-2xl px-5 py-3 shadow-2xl shadow-black/60">
        <button
          onClick={onTogglePlay}
          aria-label={isPlaying ? "Pausa scroll automatico" : "Avvia scroll automatico"}
          className={`flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-200 ${
            isPlaying ? "bg-orange-500 hover:bg-orange-400 text-black shadow-lg shadow-orange-500/30" : "bg-zinc-800 hover:bg-zinc-700 text-white"
          }`}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4" fill="currentColor" aria-hidden="true" />
          ) : (
            <Play className="w-4 h-4" fill="currentColor" aria-hidden="true" />
          )}
        </button>

        <div className="w-px h-6 bg-zinc-700" aria-hidden="true" />

        <div className="flex items-center gap-2">
          <Gauge className="w-4 h-4 text-zinc-500" aria-hidden="true" />
          <span className="text-xs text-zinc-400 font-medium whitespace-nowrap">
            Velocità: <span className="text-orange-400 font-bold">{speed}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-600" aria-hidden="true">
            1
          </span>
          <input
            type="range"
            min={1}
            max={10}
            value={speed}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            aria-label={`Velocità scroll: ${speed}`}
            className="w-28 sm:w-36 h-1.5 accent-orange-500 cursor-pointer"
          />
          <span className="text-xs text-zinc-600" aria-hidden="true">
            10
          </span>
        </div>

        <div className="w-px h-6 bg-zinc-700" aria-hidden="true" />

        <button
          onClick={handleDismiss}
          aria-label="Chiudi scroll automatico"
          className="flex items-center justify-center w-7 h-7 rounded-lg text-zinc-600 hover:text-zinc-300 hover:bg-white/5 transition-colors"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
