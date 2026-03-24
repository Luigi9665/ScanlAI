"use client";

import { useRef, useEffect } from "react";
import { ChapterTextBlockDto, TextKind } from "@/types/models";
import { TextBlockCard } from "./text-block-card";
import { MessageSquare, AlertTriangle } from "lucide-react";

interface TextPhaseProps {
  textBlocks: ChapterTextBlockDto[];
  panelIndex: number;
  onChangeText: (panelIndex: number, blockId: number, value: string) => void;
  onChangeType: (panelIndex: number, blockId: number, value: TextKind) => void;
  onChangeColor: (panelIndex: number, blockId: number, value: string) => void;
  onChangeOutline: (panelIndex: number, blockId: number, value: boolean) => void;
  /** Triggera lo scroll del PanelNavigator verso il balloon specificato. */
  onFocusBlock?: (x1: number, y1: number, x2: number, y2: number) => void;
}

export function TextPhase({ textBlocks, panelIndex, onChangeText, onChangeType, onChangeColor, onChangeOutline, onFocusBlock }: TextPhaseProps) {
  const textScrollRef = useRef<HTMLDivElement>(null);

  // Resetta lo scroll della lista testi ogni volta che cambia pannello
  useEffect(() => {
    if (textScrollRef.current) {
      textScrollRef.current.scrollTop = 0;
    }
  }, [panelIndex]);
  const emptyCount = textBlocks.filter((tb) => !tb.originalText || tb.originalText.trim() === "").length;
  const manualCount = textBlocks.filter((tb) => tb.needsReview).length;

  return (
    <div className="flex flex-col gap-4 min-w-0 w-full">
      {/* Section header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-1 h-6 bg-orange-500 rounded-full flex-shrink-0" />
          <MessageSquare className="w-4 h-4 text-zinc-500 flex-shrink-0" />
          <span className="text-sm font-bold text-white">Blocchi di testo</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Total count badge */}
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-1 rounded-lg">
            {textBlocks.length} {textBlocks.length === 1 ? "balloon" : "balloon"}
          </span>

          {/* Badge testo grande — richiede inserimento manuale */}
          {manualCount > 0 && (
            <span
              title={`${manualCount} region${manualCount === 1 ? "e" : "i"} di testo grande rilevat${manualCount === 1 ? "a" : "e"} — inserisci il testo manualmente`}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-red-300 bg-red-500/15 border border-red-500/40 px-2.5 py-1 rounded-lg cursor-help"
            >
              <AlertTriangle className="w-3 h-3 flex-shrink-0" />
              {manualCount} manuale
            </span>
          )}

          {/* Warning badge vuoti */}
          {emptyCount > 0 && (
            <span
              title={`${emptyCount} blocch${emptyCount === 1 ? "o" : "i"} senza testo originale OCR — potrebbero causare errori in fase di salvataggio`}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-500/40 px-2.5 py-1 rounded-lg cursor-help"
            >
              <AlertTriangle className="w-3 h-3 flex-shrink-0" />
              {emptyCount} vuot{emptyCount === 1 ? "o" : "i"}
            </span>
          )}
        </div>
      </div>

      {/* Banner testo grande — inserimento manuale richiesto */}
      {manualCount > 0 && (
        <div className="flex items-start gap-2.5 px-3.5 py-2.5 bg-red-500/10 border border-red-500/30 rounded-xl">
          <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-red-300 leading-relaxed">
            <span className="font-bold">{manualCount} region{manualCount === 1 ? "e" : "i"} di testo grande</span> rilevat{manualCount === 1 ? "a" : "e"} ma non trascritte dall&apos;OCR.
            Inserisci il testo manualmente nei campi evidenziati in rosso qui sotto.
          </p>
        </div>
      )}

      {/* Warning banner se ci sono blocchi vuoti */}
      {emptyCount > 0 && (
        <div className="flex items-start gap-2.5 px-3.5 py-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl">
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-300 leading-relaxed">
            {emptyCount} blocch{emptyCount === 1 ? "o" : "i"} senza testo OCR. Verifica prima di salvare per evitare dati incompleti.
          </p>
        </div>
      )}

      {/* Empty state */}
      {textBlocks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-16 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/50">
          <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
            <MessageSquare className="w-6 h-6 text-zinc-600" />
          </div>
          <div className="text-center">
            <p className="text-white text-sm font-semibold mb-1">Nessun blocco rilevato</p>
            <p className="text-zinc-500 text-xs max-w-xs">Nessun blocco di testo trovato per questo pannello.</p>
          </div>
        </div>
      ) : (
        <div
          ref={textScrollRef}
          id="text-phase-scroll"
          className="flex flex-col gap-2.5 overflow-y-auto min-w-0"
          style={{
            maxHeight: "clamp(300px, 75vh, 900px)",
            scrollbarWidth: "thin",
            scrollbarColor: "#f97316 #020617",
          }}
        >
          {textBlocks.map((tb) => (
            <TextBlockCard
              key={tb.id}
              block={tb}
              panelIndex={panelIndex}
              onChangeText={onChangeText}
              onChangeType={onChangeType}
              onChangeColor={onChangeColor}
              onChangeOutline={onChangeOutline}
              onFocusBlock={onFocusBlock}
            />
          ))}

          <div className="h-2 flex-shrink-0" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
