"use client";

import { Chapter, ChapterStatus } from "@/types/models";
import { Scan, PenLine, Layers, BookCheck, Clock, BookOpen, RotateCcw, Eraser } from "lucide-react";

interface ChapterTableProps {
  chapters: Chapter[];
  onStartAnalysis: (id: number) => void;
  onRevision: (id: number) => void;
  onClean: (id: number) => void;
  onTypeset: (id: number) => void;
  handleForceUnlock: (id: number) => void;
}

const STATUS_CONFIG: Record<number, { label: string; bg: string; text: string; dot: string; pulse?: boolean }> = {
  [ChapterStatus.Uploaded]: {
    label: "Da Analizzare",
    bg: "bg-sky-500/10",
    text: "text-sky-400",
    dot: "bg-sky-400",
  },
  [ChapterStatus.OcrProcessing]: {
    label: "In Analisi…",
    bg: "bg-violet-500/10",
    text: "text-violet-400",
    dot: "bg-violet-400",
    pulse: true,
  },
  [ChapterStatus.PendingRevision]: {
    label: "In Revisione",
    bg: "bg-orange-500/10",
    text: "text-orange-400",
    dot: "bg-orange-400",
    pulse: true,
  },
  [ChapterStatus.Cleaning]: {
    label: "In Pulizia…",
    bg: "bg-teal-500/10",
    text: "text-teal-400",
    dot: "bg-teal-400",
    pulse: true,
  },
  [ChapterStatus.ReadyForTypeset]: {
    label: "Pronto Typeset",
    bg: "bg-amber-500/10",
    text: "text-amber-400",
    dot: "bg-amber-400",
  },
  [ChapterStatus.Typesetting]: {
    label: "In Typesetting…",
    bg: "bg-fuchsia-500/10",
    text: "text-fuchsia-400",
    dot: "bg-fuchsia-400",
    pulse: true,
  },
  [ChapterStatus.Published]: {
    label: "Pubblicato",
    bg: "bg-green-500/10",
    text: "text-green-400",
    dot: "bg-green-500",
  },
};

function StatusBadge({ status }: { status: number }) {
  const cfg = STATUS_CONFIG[status] ?? {
    label: "Sconosciuto",
    bg: "bg-zinc-900",
    text: "text-zinc-500",
    dot: "bg-zinc-600",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border border-white/5 ${cfg.bg} ${cfg.text} flex-shrink-0`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot} ${cfg.pulse ? "animate-pulse" : ""}`} />
      {cfg.label}
    </span>
  );
}

function ChapterActions({
  chapter,
  onStartAnalysis,
  onRevision,
  onClean,
  onTypeset,
  onForceUnlock,
}: {
  chapter: Chapter;
  onStartAnalysis: (id: number) => void;
  onRevision: (id: number) => void;
  onClean: (id: number) => void;
  onTypeset: (id: number) => void;
  onForceUnlock: (id: number) => void;
}) {
  switch (chapter.status) {
    case ChapterStatus.Uploaded:
      return (
        <button
          type="button"
          onClick={() => onStartAnalysis(chapter.id)}
          title="Avvia analisi OCR"
          className="inline-flex items-center gap-1.5 h-9 min-w-[44px] px-3 sm:px-4 rounded-xl text-sm font-semibold bg-orange-500/15 text-orange-400 border border-orange-500/30 hover:bg-orange-500 hover:text-black hover:border-orange-500 shadow-sm transition-all duration-200"
        >
          <Scan className="h-3.5 w-3.5 flex-shrink-0" />
          <span className="hidden sm:inline">Analizza</span>
        </button>
      );
    case ChapterStatus.PendingRevision:
      return (
        <div className="flex gap-2 items-center">
          <button
            type="button"
            onClick={() => onRevision(chapter.id)}
            title="Apri revisione"
            className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-4 rounded-xl text-sm font-semibold bg-orange-500/15 text-orange-400 border border-orange-500/30 hover:bg-orange-500 hover:text-black hover:border-orange-500 shadow-sm transition-all duration-200"
          >
            <PenLine className="h-3.5 w-3.5 flex-shrink-0" />
            <span className="hidden sm:inline">Revisiona</span>
          </button>
          <button
            type="button"
            onClick={() => onClean(chapter.id)}
            title="Forza pulizia immagini (Inpainting)"
            className="inline-flex items-center justify-center h-9 w-9 rounded-xl text-zinc-400 bg-zinc-900 border border-zinc-800 hover:text-teal-400 hover:border-teal-500/50 hover:bg-teal-500/10 transition-all duration-200"
          >
            <Eraser className="h-4 w-4 flex-shrink-0" />
          </button>
        </div>
      );
    case ChapterStatus.ReadyForTypeset:
      return (
        <div className="flex gap-2 items-center">
          <button
            type="button"
            onClick={() => onTypeset(chapter.id)}
            title="Avvia typesetting"
            className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-4 rounded-xl text-sm font-semibold bg-violet-500/15 text-violet-400 border border-violet-500/30 hover:bg-violet-500 hover:text-white hover:border-violet-500 shadow-sm transition-all duration-200"
          >
            <Layers className="h-3.5 w-3.5 flex-shrink-0" />
            <span className="hidden sm:inline">Typeset</span>
          </button>
          {/* Se uno vuole correggere i testi dopo aver fatto clean e non vuole typesettare subito */}
          <button
            type="button"
            onClick={() => onRevision(chapter.id)}
            title="Apri revisione"
            className="inline-flex items-center justify-center h-9 w-9 rounded-xl text-zinc-400 bg-zinc-900 border border-zinc-800 hover:text-orange-400 hover:border-orange-500/50 hover:bg-orange-500/10 transition-all duration-200"
          >
            <PenLine className="h-4 w-4 flex-shrink-0" />
          </button>
        </div>
      );
    case ChapterStatus.Published:
      return (
        <span className="inline-flex items-center gap-1.5 text-sm text-green-400 font-semibold pr-2">
          <BookCheck className="h-4 w-4 flex-shrink-0" />
          <span className="hidden sm:inline">Pubblicato</span>
        </span>
      );
    case ChapterStatus.OcrProcessing:
    case ChapterStatus.Cleaning:
    case ChapterStatus.Typesetting:
      return (
        <div className="flex items-center justify-end gap-1.5 w-full">
          <span className="inline-flex items-center gap-1.5 text-sm text-violet-400 font-medium mr-1">
            <Clock className="h-4 w-4 flex-shrink-0 animate-pulse" />
            <span className="hidden lg:inline">In elaborazione…</span>
          </span>
          <button
            type="button"
            onClick={() => onForceUnlock(chapter.id)}
            title="Sblocca capitolo (Forza reset stato)"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all duration-200 flex-shrink-0 group/reset"
          >
            <RotateCcw className="w-4 h-4 group-hover/reset:rotate-180 transition-transform duration-500 ease-out" />
          </button>
        </div>
      );
    default:
      return null;
  }
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function ChapterTable({ chapters, onStartAnalysis, onRevision, onClean, onTypeset, handleForceUnlock }: ChapterTableProps) {
  if (chapters.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/50">
        <BookOpen className="w-10 h-10 text-zinc-700" />
        <p className="text-zinc-500 text-sm text-center">Nessun capitolo trovato per questo filtro.</p>
      </div>
    );
  }

  return (
    <>
      <div className="hidden md:block rounded-2xl border border-zinc-800/60 overflow-hidden bg-zinc-950 shadow-xl">
        <div className="grid grid-cols-[1fr_160px_140px_180px] px-5 py-3 border-b border-zinc-800/60 bg-black/30">
          {["Serie / Capitolo", "Stato", "Creato il", "Azioni"].map((h, i) => (
            <span key={h} className={`text-xs font-bold uppercase tracking-[0.2em] text-zinc-600 ${i === 3 ? "text-right" : ""}`}>
              {h}
            </span>
          ))}
        </div>

        <div className="divide-y divide-zinc-800/40">
          {chapters.map((chapter) => (
            <div
              key={chapter.id}
              className="grid grid-cols-[1fr_160px_140px_180px] px-5 py-4 items-center hover:bg-white/[0.02] transition-colors duration-150 group"
            >
              <div className="min-w-0 pr-4">
                <p className="text-sm font-bold text-white truncate group-hover:text-orange-400 transition-colors duration-150">
                  {chapter.seriesTitle ?? "Serie sconosciuta"}
                </p>
                <p className="text-xs text-zinc-500 font-medium mt-0.5">Capitolo {chapter.chapterNumber}</p>
              </div>

              <div>
                <StatusBadge status={chapter.status} />
              </div>

              <p className="text-xs text-zinc-500 font-medium tabular-nums">{formatDate(chapter.createdAt)}</p>

              <div className="flex justify-end w-full">
                <ChapterActions
                  chapter={chapter}
                  onStartAnalysis={onStartAnalysis}
                  onRevision={onRevision}
                  onClean={onClean}
                  onTypeset={onTypeset}
                  onForceUnlock={handleForceUnlock}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="md:hidden flex flex-col gap-2.5">
        {chapters.map((chapter) => (
          <div key={chapter.id} className="bg-zinc-950 border border-zinc-800/60 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-white leading-tight truncate">{chapter.seriesTitle ?? "Serie sconosciuta"}</p>
                <p className="text-xs text-zinc-500 font-medium mt-0.5">Capitolo {chapter.chapterNumber}</p>
              </div>
              <StatusBadge status={chapter.status} />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-zinc-800/50">
              <p className="text-xs text-zinc-600 font-medium tabular-nums">{formatDate(chapter.createdAt)}</p>
              <div className="flex-1 flex justify-end">
                <ChapterActions
                  chapter={chapter}
                  onStartAnalysis={onStartAnalysis}
                  onRevision={onRevision}
                  onClean={onClean}
                  onTypeset={onTypeset}
                  onForceUnlock={handleForceUnlock}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
