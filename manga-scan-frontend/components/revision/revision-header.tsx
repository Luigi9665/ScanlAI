"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, Save, RefreshCw, Loader2, ChevronRight, AlertTriangle, FileText, Stamp, CreditCard, Network } from "lucide-react";
import { useState } from "react";

export type RevisionPhase = "text" | "watermark" | "credits" | "groups";

interface RevisionHeaderProps {
  chapterId: number;
  phase: RevisionPhase;
  isSaving: boolean;
  isCompleting: boolean;
  allWatermarksConfirmed: boolean;
  allCreditsConfirmed: boolean;
  onPhaseChange: (phase: RevisionPhase) => void;
  onSaveText: () => void;
  onSaveWatermarks: () => void;
  onSaveCredits: () => void;
  onReset: () => void;
  onCompleteRevision: () => void;
}

const PHASE_META = {
  text: {
    label: "Fase 1",
    title: "Testi OCR",
    description: "Correggi i testi rilevati dall'OCR. I balloon vuoti sono evidenziati in giallo.",
    icon: FileText,
  },
  watermark: {
    label: "Fase 2",
    title: "Loghi In-Line",
    description: "Seleziona e copri i loghetti piccoli di Asura presenti tra le vignette.",
    icon: Stamp,
  },
  credits: {
    label: "Fase 3",
    title: "Poster Crediti",
    description: "Seleziona e copri il mega-poster dei crediti di Asura a fine pagina.",
    icon: CreditCard,
  },
  groups: {
    label: "Fase 4",
    title: "Revisione Gruppi",
    description: "Controlla i contesti semantici generati. La generazione avviene in automatico all'ingresso in questa fase.",
    icon: Network,
  },
};

function ResetConfirmDialog({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4 text-red-400" />
          </div>
          <div>
            <h3 className="text-base font-black text-white mb-1">Reset OCR</h3>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Verranno eliminati <span className="text-white font-semibold">tutti i blocchi di testo</span> del capitolo. Questa operazione è{" "}
              <span className="text-red-400 font-semibold">irreversibile</span>.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 justify-end mt-5">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 px-4 text-sm font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl transition-all duration-200"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-9 px-4 text-sm font-bold text-red-400 bg-red-500/10 border border-red-500/30 hover:border-red-500/60 hover:bg-red-500/20 rounded-xl transition-all duration-200 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sì, resetta
          </button>
        </div>
      </div>
    </div>
  );
}

export function RevisionHeader({ chapterId, phase, isSaving, onPhaseChange, onSaveText, onSaveWatermarks, onSaveCredits, onReset }: RevisionHeaderProps) {
  const router = useRouter();
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const meta = PHASE_META[phase];
  const PhaseIcon = meta.icon;

  const handleResetConfirmed = () => {
    setShowResetConfirm(false);
    onReset();
  };

  // ORDINE CORRETTO DELLE FASI
  const phaseOrder: RevisionPhase[] = ["text", "watermark", "credits", "groups"];

  return (
    <>
      {showResetConfirm && <ResetConfirmDialog onConfirm={handleResetConfirmed} onCancel={() => setShowResetConfirm(false)} />}

      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          {/* Back button + chapter badge — always visible in all phases */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="inline-flex items-center gap-2 h-9 px-3 rounded-xl text-sm font-semibold text-zinc-500 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all duration-200"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Dashboard</span>
            </button>
            <span className="inline-flex items-center h-6 px-2 text-[10px] font-bold text-orange-400 bg-orange-500/10 border border-orange-500/20 rounded-lg">
              Cap. #{chapterId}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {phaseOrder.map((p, idx) => {
              const m = PHASE_META[p];
              const isActive = phase === p;
              const isPast = phaseOrder.indexOf(p) < phaseOrder.indexOf(phase);
              return (
                <div key={p} className="flex items-center gap-1.5">
                  <div
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border transition-all duration-200 ${isActive ? "bg-orange-500/15 border-orange-500/40 text-orange-400" : isPast ? "bg-green-500/10 border-green-500/20 text-green-500" : "bg-zinc-900 border-zinc-800 text-zinc-600"}`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full text-[10px] font-black flex items-center justify-center flex-shrink-0 ${isActive ? "bg-orange-500 text-black" : isPast ? "bg-green-500 text-black" : "bg-zinc-800 text-zinc-500"}`}
                    >
                      {isPast ? "✓" : idx + 1}
                    </span>
                    <span className="hidden sm:inline">{m.title}</span>
                  </div>
                  {idx < phaseOrder.length - 1 && <div className="w-3 h-px bg-zinc-800 flex-shrink-0" />}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
              <PhaseIcon className="w-5 h-5 text-orange-500" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-0.5">
                <span className="text-xs font-bold uppercase tracking-[0.25em] text-orange-500">{meta.label}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-none">{meta.title}</h1>
              <p className="text-sm text-zinc-500 mt-1 leading-relaxed max-w-lg">{meta.description}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
            {/* ---- FASE 1: TESTI ---- */}
            {phase === "text" && (
              <>
                <div className="flex items-center pl-2 border-l border-zinc-800/60">
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(true)}
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold text-red-400 bg-red-500/5 border border-red-500/20 hover:border-red-500/50 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                    <span className="hidden sm:inline">Reset OCR</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onSaveText}
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 h-10 px-4 sm:px-5 rounded-xl text-sm font-bold bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
                >
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  <span className="hidden sm:inline">Salva testi</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPhaseChange("watermark")}
                  className="inline-flex items-center gap-2 h-10 px-4 sm:px-5 rounded-xl text-sm font-bold bg-orange-500 hover:bg-orange-400 text-black shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all duration-200"
                >
                  <span className="hidden sm:inline">Avanti — Loghi</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            {/* ---- FASE 2: WATERMARK ---- */}
            {phase === "watermark" && (
              <>
                <button
                  type="button"
                  onClick={() => onPhaseChange("text")}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all duration-200"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Testi</span>
                </button>
                <button
                  type="button"
                  onClick={onSaveWatermarks}
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 h-10 px-4 sm:px-5 rounded-xl text-sm font-bold bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
                >
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  <span className="hidden sm:inline">Salva loghi</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPhaseChange("credits")}
                  className="inline-flex items-center gap-2 h-10 px-4 sm:px-5 rounded-xl text-sm font-bold bg-orange-500 hover:bg-orange-400 text-black shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all duration-200"
                >
                  <span className="hidden sm:inline">Avanti — Crediti</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            {/* ---- FASE 3: CREDITS ---- */}
            {phase === "credits" && (
              <>
                <button
                  type="button"
                  onClick={() => onPhaseChange("watermark")}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all duration-200"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Loghi</span>
                </button>
                <button
                  type="button"
                  onClick={onSaveCredits}
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 h-10 px-4 sm:px-5 rounded-xl text-sm font-bold bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
                >
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  <span className="hidden sm:inline">Salva crediti</span>
                </button>
                {/* Il click qui porta alla fase Gruppi. Il componente GroupsPhase scatterà in automatico e farà la POST */}
                <button
                  type="button"
                  onClick={() => onPhaseChange("groups")}
                  className="inline-flex items-center gap-2 h-10 px-4 sm:px-5 rounded-xl text-sm font-bold bg-orange-500 hover:bg-orange-400 text-black shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all duration-200"
                >
                  <span className="hidden sm:inline">Avanti — Gruppi</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            {/* ---- FASE 4: GROUPS ---- */}
            {phase === "groups" && (
              <>
                <button
                  type="button"
                  onClick={() => onPhaseChange("credits")}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all duration-200"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Crediti</span>
                </button>
                {/* 
                  Il tasto finale "Traduci / Completa" si trova fisicamente dentro 
                  il componente GroupsPhase (generato da Claude) in modo da poter validare se 
                  ci sono gruppi con modifiche non salvate prima di procedere. 
                */}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
