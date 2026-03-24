"use client";

import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, Wifi, WifiOff, X, Zap } from "lucide-react";
import { usePipelineSignalR } from "./usePipelineSignalR";
import { ProgressBar, LiveMessage } from "./PipelineProgressBar";
import { PHASES, PHASE_ORDER, PhaseRow } from "./PipelinePhaseList";
import { PhaseState } from "./types";

export interface PipelineProgressModalProps {
  chapterId: number;
  isOpen: boolean;
  currentAction: string;
  onClose: () => void;
  onComplete?: () => void;
}

export function PipelineProgressModal({ chapterId, isOpen, currentAction, onClose, onComplete }: PipelineProgressModalProps) {
  const { connStatus, progress, liveMessage, currentPhase, isDone, hasError, errorMessage } = usePipelineSignalR(chapterId, isOpen, onComplete);

  if (!isOpen) return null;

  // NUOVA LOGICA: Filtra le fasi in base all'azione corrente
  const actionLower = currentAction.toLowerCase();
  const isTranslationOnly = actionLower.includes("traduz");
  const isCleaningOnly = actionLower.includes("pulizi") || actionLower.includes("clean");
  const isTypesettingOnly = actionLower.includes("typeset");

  // Mostra solo le fasi rilevanti per l'azione corrente, o tutte (analisi) se non è un'azione specifica
  const visiblePhases = PHASES.filter((p) => {
    if (isTranslationOnly) return p.key === "translating";
    if (isCleaningOnly) return p.key === "cleaning";
    if (isTypesettingOnly) return p.key === "typesetting";
    // Se è "Elaborazione AI / Analisi", mostriamo OCR e Watermark
    return p.key === "ocr" || p.key === "watermark";
  });

  const phaseStates: PhaseState[] = visiblePhases.map((p) => {
    const currentIdx = PHASE_ORDER.indexOf(currentPhase);
    const phaseIdx = PHASE_ORDER.indexOf(p.key);

    if (isDone) return { key: p.key, status: "done" };
    if (currentIdx < 0 || currentPhase === "idle") return { key: p.key, status: "pending" };
    if (phaseIdx < currentIdx) return { key: p.key, status: "done" };
    if (phaseIdx === currentIdx) return { key: p.key, status: "active" };
    return { key: p.key, status: "pending" };
  });

  const activePhase = visiblePhases.find((p) => p.key === currentPhase);
  const completedCount = phaseStates.filter((s) => s.status === "done").length;

  return (
    <>
      <style>{`
        @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
        @keyframes pulse-dot { 0%, 100% { opacity: 1; transform: translateY(-50%) scale(1); } 50% { opacity: 0.5; transform: translateY(-50%) scale(1.4); } }
        @keyframes fade-in-up { from { opacity: 0; transform: translateY(12px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes modal-backdrop { from { opacity: 0; } to { opacity: 1; } }
        .pipeline-modal-enter { animation: fade-in-up 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .pipeline-backdrop-enter { animation: modal-backdrop 0.25s ease forwards; }
        @keyframes orbit { from { transform: rotate(0deg) translateX(22px) rotate(0deg); } to { transform: rotate(360deg) translateX(22px) rotate(-360deg); } }
        .orbit-dot { animation: orbit 2.4s linear infinite; }
      `}</style>

      <div
        className="pipeline-backdrop-enter fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        onClick={(e) => {
          if (isDone && e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className="pipeline-modal-enter relative w-full max-w-md overflow-hidden rounded-2xl border border-zinc-800/80 shadow-2xl shadow-black/60"
          style={{ background: "linear-gradient(160deg, #18181b 0%, #09090b 60%, #0c0a00 100%)" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="absolute top-0 left-0 right-0 h-px"
            style={{ background: "linear-gradient(90deg, transparent, rgba(249,115,22,0.7) 40%, rgba(251,146,60,0.5) 60%, transparent)" }}
          />
          <div
            className="absolute -top-20 -right-20 w-56 h-56 rounded-full pointer-events-none"
            style={{ background: "radial-gradient(circle, rgba(249,115,22,0.07) 0%, transparent 70%)" }}
          />

          <div className="relative flex items-start justify-between gap-3 px-5 pt-5 pb-4">
            <div className="flex items-start gap-3">
              <div className="relative w-11 h-11 flex-shrink-0 flex items-center justify-center mt-0.5">
                <div className="absolute inset-0 rounded-full border border-orange-500/20" />
                {!isDone && <div className="absolute w-1.5 h-1.5 rounded-full bg-orange-500 orbit-dot" />}
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-500 ${isDone ? "bg-green-500/15 border border-green-500/30" : hasError ? "bg-red-500/15 border border-red-500/30" : "bg-orange-500/15 border border-orange-500/30"}`}
                  style={isDone ? { boxShadow: "0 0 16px rgba(34,197,94,0.4)" } : hasError ? {} : { boxShadow: "0 0 16px rgba(249,115,22,0.35)" }}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-4 h-4 text-green-400" />
                  ) : hasError ? (
                    <AlertTriangle className="w-4 h-4 text-red-400" />
                  ) : (
                    <Zap className="w-4 h-4 text-orange-400" />
                  )}
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-orange-500 mb-0.5">Pipeline · Cap. #{chapterId}</p>
                <h2 className="text-base font-black text-white leading-tight">{isDone ? "Completato!" : hasError ? "Errore pipeline" : currentAction}</h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {isDone
                    ? "Tutte le fasi sono state completate con successo."
                    : hasError
                      ? "Si è verificato un errore durante l'elaborazione."
                      : "Elaborazione in corso — non chiudere questa finestra."}
                </p>
              </div>
            </div>
            <div
              className={`flex-shrink-0 flex items-center gap-1.5 text-[10px] font-bold px-2 py-1 rounded-lg border transition-all duration-300 ${connStatus === "connected" ? "bg-green-500/10 border-green-500/20 text-green-500" : connStatus === "connecting" ? "bg-amber-500/10 border-amber-500/20 text-amber-400" : "bg-red-500/10 border-red-500/20 text-red-400"}`}
            >
              {connStatus === "connected" ? (
                <Wifi className="w-3 h-3" />
              ) : connStatus === "connecting" ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <WifiOff className="w-3 h-3" />
              )}
              <span className="hidden sm:inline">{connStatus === "connected" ? "Live" : connStatus === "connecting" ? "..." : "Off"}</span>
            </div>
          </div>

          <div className="px-5 pb-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-400">
                {activePhase ? (
                  <span className={activePhase.color}>{activePhase.label}</span>
                ) : isDone ? (
                  <span className="text-green-400">Completato</span>
                ) : (
                  <span>In attesa…</span>
                )}
              </span>
              <span className={`text-xl font-black tabular-nums transition-colors duration-300 ${isDone ? "text-green-400" : "text-orange-400"}`}>
                {Math.round(progress)}
                <span className="text-sm font-semibold ml-0.5 opacity-60">%</span>
              </span>
            </div>
            <ProgressBar value={progress} />
            <LiveMessage message={liveMessage} />
            {hasError && errorMessage && (
              <div className="flex items-start gap-2 bg-red-950/40 border border-red-900/50 rounded-xl px-3 py-2.5 mt-1">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-red-300 leading-relaxed">{errorMessage}</p>
              </div>
            )}
          </div>

          <div className="h-px bg-zinc-800/60 mx-5" />

          <div className="px-4 py-3 flex flex-col gap-0.5">
            <div className="flex items-center justify-between px-1 mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-700">Fasi</span>
              <span className="text-[10px] font-semibold text-zinc-600 tabular-nums">
                {completedCount}/{visiblePhases.length}
              </span>
            </div>
            {visiblePhases.map((phase) => {
              const stateEntry = phaseStates.find((s) => s.key === phase.key);
              const status = stateEntry?.status ?? "pending";
              const isCurrent = phase.key === currentPhase && !isDone;
              return <PhaseRow key={phase.key} phase={phase} status={status} isCurrent={isCurrent} />;
            })}
          </div>

          <div className="px-5 pb-5 pt-3 flex items-center justify-between gap-3">
            {!isDone && !hasError && <p className="text-[10px] text-zinc-700 flex-1">L&apos;elaborazione continua anche se navighi via.</p>}
            {hasError && <p className="text-[10px] text-red-600 flex-1">Controlla i log o riprova più tardi.</p>}
            {isDone && (
              <p className="text-[10px] text-green-600 flex-1 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Pipeline completata con successo.
              </p>
            )}

            <button
              type="button"
              onClick={onClose}
              disabled={!isDone && !hasError}
              className={`inline-flex items-center gap-2 h-9 px-4 rounded-xl text-sm font-bold transition-all duration-300 flex-shrink-0 ${isDone ? "bg-orange-500 hover:bg-orange-400 text-black shadow-lg shadow-orange-500/30 hover:shadow-orange-500/50" : hasError ? "bg-red-500/15 border border-red-500/25 text-red-400 hover:bg-red-500/25" : "bg-zinc-900 border border-zinc-800 text-zinc-600 cursor-not-allowed"}`}
            >
              {isDone ? (
                <>
                  <span className="hidden sm:inline">Continua</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : hasError ? (
                <>
                  <X className="w-4 h-4" />
                  Chiudi
                </>
              ) : (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span className="hidden sm:inline">Elaborazione…</span>
                </>
              )}
            </button>
          </div>
          <div
            className={`absolute bottom-0 left-0 right-0 h-px transition-all duration-500 ${isDone ? "opacity-100" : "opacity-60"}`}
            style={{
              background: isDone
                ? "linear-gradient(90deg, transparent, rgba(34,197,94,0.6) 40%, rgba(74,222,128,0.4) 60%, transparent)"
                : "linear-gradient(90deg, transparent, rgba(249,115,22,0.4) 50%, transparent)",
            }}
          />
        </div>
      </div>
    </>
  );
}
