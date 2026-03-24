"use client";

import { useState, useEffect, memo } from "react";
import { AlertTriangle, Type, Palette, Sparkles, Loader2, Languages, Eraser, Plus, Crosshair } from "lucide-react";
import { ChapterTextBlockDto, TextKind } from "@/types/models";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cleanOcrText } from "@/lib/ocr-cleaner";

interface TextBlockCardProps {
  block: ChapterTextBlockDto;
  panelIndex: number;
  onChangeText: (panelIndex: number, blockId: number, value: string) => void;
  onChangeType: (panelIndex: number, blockId: number, value: TextKind) => void;
  onChangeColor: (panelIndex: number, blockId: number, hexColor: string, gradientStartHex?: string | null, gradientEndHex?: string | null) => void;
  onChangeOutline: (panelIndex: number, blockId: number, value: boolean) => void;
  /** Triggera lo scroll del PanelNavigator verso il balloon di questo blocco. */
  onFocusBlock?: (x1: number, y1: number, x2: number, y2: number) => void;
}

// ── Punctuation highlight overlay ────────────────────────────────────────────
// Caratteri che "spiccano" in arancione per rilevare errori tipografici OCR
const PUNCT_SET = new Set<string>([
  ",", ".", ":", ";", "?", "!", '"', "'",
  "\u2026", // …
  "\u2013", "\u2014", // – —
  "\u201C", "\u201D", // " "
  "\u2018", "\u2019", // ' '
  "-",
]);

interface HighlightSegment {
  chars: string;
  isPunct: boolean;
}

function buildHighlightSegments(text: string): HighlightSegment[] {
  const segments: HighlightSegment[] = [];
  if (!text) return segments;
  let current = "";
  let currentIsPunct = PUNCT_SET.has(text[0]);
  for (const char of text) {
    const isPunct = PUNCT_SET.has(char);
    if (isPunct !== currentIsPunct) {
      if (current) segments.push({ chars: current, isPunct: currentIsPunct });
      current = char;
      currentIsPunct = isPunct;
    } else {
      current += char;
    }
  }
  if (current) segments.push({ chars: current, isPunct: currentIsPunct });
  return segments;
}

/**
 * Overlay sovrapposto alla <textarea> per evidenziare la punteggiatura.
 *
 * Tecnica: il testo nella textarea è `color: transparent` (cursore e selezione
 * restano funzionanti tramite caret-color). L'overlay riproduce tutto il testo
 * con le stesse metriche tipografiche, colorando di arancione i soli caratteri
 * di punteggiatura. pointer-events: none garantisce che l'input non sia bloccato.
 *
 * Limitazione nota: il testo selezionato non è visibile all'interno della selezione
 * (la selezione del browser usa comunque il testo reale). Lo spellcheck rimane attivo.
 */
const PunctuationOverlay = memo(function PunctuationOverlay({ text }: { text: string }) {
  const segments = buildHighlightSegments(text);
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 z-10 pointer-events-none select-none overflow-hidden rounded-xl px-3 py-2.5 text-sm whitespace-pre-wrap break-words"
      style={{ fontFamily: "inherit", lineHeight: "1.25rem", wordBreak: "break-word" }}
    >
      {segments.map((seg, i) =>
        seg.isPunct ? (
          <span key={i} className="text-orange-400 font-bold">
            {seg.chars}
          </span>
        ) : (
          <span key={i} className="text-zinc-300">
            {seg.chars}
          </span>
        ),
      )}
    </div>
  );
});

const COLOR_PALETTE = ["#000000", "#ffffff", "#f97316", "#22c55e", "#3b82f6", "#e11d48", "#a855f7", "#facc15", "#94a3b8"];
const GRADIENT_PALETTES = [
  { start: "#facc15", end: "#f97316" },
  { start: "#ff7eb3", end: "#ff758c" },
  { start: "#00c6ff", end: "#0072ff" },
  { start: "#43e97b", end: "#38f9d7" },
  { start: "#e11d48", end: "#7f1d1d" },
  { start: "#e0c3fc", end: "#8ec5fc" },
  { start: "#0E0D15", end: "#43308C" },
];

const TYPE_OPTIONS: { value: TextKind; label: string; abbr: string }[] = [
  { value: "dialogue", label: "Dialogo", abbr: "D" },
  { value: "narration", label: "Narratore", abbr: "N" },
  { value: "thought", label: "Pensiero", abbr: "P" },
];

export function TextBlockCard({ block, panelIndex, onChangeText, onChangeType, onChangeColor, onChangeOutline, onFocusBlock }: TextBlockCardProps) {
  const [isCleaning, setIsCleaning] = useState(false);

  // --- STATI LOCALI PER OTTIMIZZARE LE PRESTAZIONI DEI COLOR PICKER ---
  const [localSolidColor, setLocalSolidColor] = useState(block.hexColor || "#000000");
  const [localGradientStart, setLocalGradientStart] = useState(block.gradientStartHex || "#ffffff");
  const [localGradientEnd, setLocalGradientEnd] = useState(block.gradientEndHex || "#000000");

  // Sincronizza stato locale quando arrivano prop nuove dal parent
  useEffect(() => {
    setLocalSolidColor(block.hexColor || "#000000");
    setLocalGradientStart(block.gradientStartHex || "#ffffff");
    setLocalGradientEnd(block.gradientEndHex || "#000000");
  }, [block.hexColor, block.gradientStartHex, block.gradientEndHex]);

  const isEmpty = !block.originalText || block.originalText.trim() === "";
  const currentType = TYPE_OPTIONS.find((o) => o.value === block.textType);
  const hasGradient = Boolean(block.gradientStartHex && block.gradientEndHex);

  const handleMagicClean = () => {
    if (isEmpty) return;
    setIsCleaning(true);
    try {
      const cleaned = cleanOcrText(block.originalText);
      onChangeText(panelIndex, block.id, cleaned);
    } catch (error) {
      console.error("Errore durante la pulizia OCR:", error);
    } finally {
      setIsCleaning(false);
    }
  };

  // Funzione chiamata in tempo reale per fluidità UI
  const handleLocalCustomColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalSolidColor(e.target.value);
  };

  const handleLocalGradientStartChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalGradientStart(e.target.value);
  };

  const handleLocalGradientEndChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalGradientEnd(e.target.value);
  };

  // Funzione chiamata SOLO quando il mouse viene rilasciato (Debounce manuale)
  const commitCustomSolidColor = () => {
    onChangeColor(panelIndex, block.id, localSolidColor, null, null);
  };

  const commitCustomGradient = () => {
    onChangeColor(panelIndex, block.id, "#FFFFFF", localGradientStart, localGradientEnd);
  };

  return (
    <div
      className={`flex flex-col gap-3 border rounded-2xl p-3.5 transition-all duration-200 ${
        block.needsReview
          ? "border-red-700/60 bg-red-950/20"
          : isEmpty
          ? "border-amber-800/50 bg-amber-950/20"
          : "border-zinc-800/60 bg-zinc-950/80 hover:border-orange-500/30"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl bg-zinc-900 border border-zinc-800 p-0.5 flex-shrink-0" role="group">
          {TYPE_OPTIONS.map((opt) => {
            const active = block.textType === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeType(panelIndex, block.id, opt.value as TextKind)}
                title={opt.label}
                aria-pressed={active}
                className={`min-w-[44px] h-8 px-3 text-[11px] font-bold rounded-lg uppercase tracking-widest transition-all duration-200 ${
                  active ? "bg-orange-500 text-black shadow-sm shadow-orange-500/30" : "text-zinc-500 hover:text-white"
                }`}
              >
                {opt.abbr}
              </button>
            );
          })}
        </div>

        <span className="text-xs font-medium text-zinc-600 hidden sm:inline flex-shrink-0">{currentType?.label}</span>

        {block.needsReview && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-400 bg-red-500/10 border border-red-500/25 px-2 py-0.5 rounded-full flex-shrink-0">
            <AlertTriangle className="h-3 w-3 flex-shrink-0" />
            Testo grande — inserisci
          </span>
        )}

        {isEmpty && !block.needsReview && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full flex-shrink-0">
            <AlertTriangle className="h-3 w-3 flex-shrink-0" />
            Vuoto
          </span>
        )}

        <div className="flex-1" />

        <button
          type="button"
          onClick={() => onChangeOutline(panelIndex, block.id, !block.hasOutline)}
          title={block.hasOutline ? "Rimuovi contorno" : "Aggiungi contorno testo"}
          aria-pressed={block.hasOutline}
          className={`inline-flex items-center gap-1.5 h-8 min-w-[44px] px-2.5 rounded-xl text-[11px] font-semibold border transition-all duration-200 flex-shrink-0 ${
            block.hasOutline ? "bg-white text-black border-white shadow-sm" : "bg-zinc-900 text-zinc-500 border-zinc-800 hover:text-white hover:border-zinc-700"
          }`}
        >
          <Type className="h-3 w-3 flex-shrink-0" />
          <span className="hidden sm:inline">Contorno</span>
        </button>

        <button
          type="button"
          onClick={handleMagicClean}
          disabled={isEmpty || isCleaning}
          title="Correggi errori comuni OCR"
          className="inline-flex items-center gap-1.5 h-8 min-w-[44px] px-2.5 rounded-xl text-[11px] font-semibold text-orange-400 bg-orange-500/10 border border-orange-500/20 hover:bg-orange-500/20 hover:border-orange-500/40 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 flex-shrink-0"
        >
          {isCleaning ? <Loader2 className="h-3.5 w-3.5 animate-spin flex-shrink-0" /> : <Sparkles className="h-3.5 w-3.5 flex-shrink-0" />}
          <span className="hidden sm:inline">Fix OCR</span>
        </button>

        {/* Portami al Balloon: visibile solo se le coordinate bbox sono disponibili */}
        {block.x1 != null && block.y1 != null && block.x2 != null && block.y2 != null && onFocusBlock && (
          <button
            type="button"
            onClick={() => onFocusBlock(block.x1!, block.y1!, block.x2!, block.y2!)}
            title="Scorri l'immagine verso questo balloon"
            aria-label="Vai al balloon"
            className="inline-flex items-center gap-1.5 h-8 min-w-[44px] px-2.5 rounded-xl text-[11px] font-semibold text-zinc-400 bg-zinc-900 border border-zinc-800 hover:text-orange-400 hover:border-orange-500/40 transition-all duration-200 flex-shrink-0"
          >
            <Crosshair className="h-3.5 w-3.5 flex-shrink-0" />
          </button>
        )}

        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              title="Cambia colore testo o gradiente"
              className="inline-flex items-center gap-1.5 h-8 min-w-[44px] px-2.5 rounded-xl text-[11px] font-semibold text-zinc-400 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 hover:text-white transition-all duration-200 flex-shrink-0"
            >
              <span
                className="w-4 h-4 rounded-full shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)] flex-shrink-0"
                style={{
                  background: hasGradient ? `linear-gradient(to bottom, ${block.gradientStartHex}, ${block.gradientEndHex})` : block.hexColor || "#000000",
                }}
              />
              <Palette className="h-3 w-3 flex-shrink-0" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-[280px] p-4 bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl shadow-black/60" align="end">
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Colore Solido</p>
                {hasGradient && (
                  <button
                    onClick={() => onChangeColor(panelIndex, block.id, "#000000", null, null)}
                    className="text-[10px] text-red-400 hover:text-red-300 flex items-center gap-1"
                  >
                    <Eraser className="w-3 h-3" />
                    Rimuovi Gradiente
                  </button>
                )}
              </div>
              <div className="grid grid-cols-5 gap-2">
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onChangeColor(panelIndex, block.id, c, null, null)}
                    title={`Solido: ${c}`}
                    className={`h-8 w-8 rounded-lg border transition-all duration-150 ${
                      !hasGradient && block.hexColor === c
                        ? "ring-2 ring-orange-500 ring-offset-2 ring-offset-zinc-950 scale-110 border-transparent"
                        : "border-zinc-800 hover:scale-110 hover:border-zinc-600"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}

                <div
                  className="relative h-8 w-8 rounded-lg border overflow-hidden flex items-center justify-center transition-all cursor-pointer group"
                  style={{
                    backgroundColor: localSolidColor,
                    borderColor: !hasGradient && !COLOR_PALETTE.includes(block.hexColor) ? "#f97316" : "#3f3f46",
                  }}
                >
                  <Plus className="w-4 h-4 text-white/50 group-hover:text-white pointer-events-none z-10" />
                  <input
                    type="color"
                    title="Scegli colore personalizzato"
                    value={localSolidColor}
                    onChange={handleLocalCustomColorChange}
                    onBlur={commitCustomSolidColor}
                    onMouseUp={commitCustomSolidColor}
                    className="absolute inset-0 w-[200%] h-[200%] -top-2 -left-2 opacity-0 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <hr className="border-zinc-800/60 my-4" />

            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-600 mb-2.5">Gradienti Verticali</p>
              <div className="grid grid-cols-4 gap-2 mb-3">
                {GRADIENT_PALETTES.map((grad, idx) => {
                  const isActiveGradient = block.gradientStartHex === grad.start && block.gradientEndHex === grad.end;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onChangeColor(panelIndex, block.id, "#FFFFFF", grad.start, grad.end)}
                      title={`Gradiente: ${grad.start} -> ${grad.end}`}
                      className={`h-8 w-full rounded-lg border transition-all duration-150 ${
                        isActiveGradient
                          ? "ring-2 ring-violet-500 ring-offset-2 ring-offset-zinc-950 scale-105 border-transparent"
                          : "border-zinc-800 hover:scale-105 hover:border-zinc-600"
                      }`}
                      style={{ background: `linear-gradient(to bottom, ${grad.start}, ${grad.end})` }}
                    />
                  );
                })}
              </div>

              <div className="flex flex-col gap-1.5 mt-2 bg-zinc-900/50 p-2.5 rounded-xl border border-zinc-800/80">
                <p className="text-[10px] text-zinc-500 mb-1">Gradiente Personalizzato</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 flex gap-2">
                    <div
                      className="flex-1 relative h-7 rounded-lg overflow-hidden border border-zinc-700 hover:border-zinc-500"
                      style={{ backgroundColor: localGradientStart }}
                    >
                      <input
                        type="color"
                        value={localGradientStart}
                        onChange={handleLocalGradientStartChange}
                        onBlur={commitCustomGradient}
                        onMouseUp={commitCustomGradient}
                        className="absolute inset-0 w-[200%] h-[200%] -top-2 -left-2 opacity-0 cursor-pointer"
                      />
                    </div>
                    <div
                      className="flex-1 relative h-7 rounded-lg overflow-hidden border border-zinc-700 hover:border-zinc-500"
                      style={{ backgroundColor: localGradientEnd }}
                    >
                      <input
                        type="color"
                        value={localGradientEnd}
                        onChange={handleLocalGradientEndChange}
                        onBlur={commitCustomGradient}
                        onMouseUp={commitCustomGradient}
                        className="absolute inset-0 w-[200%] h-[200%] -top-2 -left-2 opacity-0 cursor-pointer"
                      />
                    </div>
                  </div>
                  <div
                    className="w-7 h-7 rounded-lg shrink-0 border border-zinc-600 shadow-inner"
                    style={{ background: `linear-gradient(to bottom, ${localGradientStart}, ${localGradientEnd})` }}
                  />
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/*
        Wrapper relativo che ospita sia la textarea che l'overlay di punteggiatura.
        La textarea ha il testo transparent (il cursore resta bianco via caretColor),
        l'overlay riproduce il testo con la punteggiatura in arancione.
        Lo spellcheck rimane attivo perché opera sul valore del DOM, non sul colore.
      */}
      <div className="relative">
        <PunctuationOverlay text={block.originalText ?? ""} />
        <textarea
          value={block.originalText ?? ""}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => onChangeText(panelIndex, block.id, e.target.value)}
          rows={3}
          className={`relative w-full resize-none text-sm bg-black/60 border rounded-xl px-3 py-2.5 outline-none placeholder-zinc-700 transition-all duration-200 focus:ring-1 text-transparent ${
            isEmpty
              ? "border-amber-800/40 focus:border-amber-500/60 focus:ring-amber-500/20"
              : "border-zinc-800 focus:border-orange-500/50 focus:ring-orange-500/20"
          }`}
          placeholder="Inserisci o correggi il testo del balloon…"
          spellCheck={true}
          lang="en-US"
          style={{ caretColor: "white", scrollbarWidth: "thin", scrollbarColor: "#3f3f46 transparent" }}
        />
      </div>

      {block.translatedText && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <Languages className="w-3 h-3 text-zinc-600 flex-shrink-0" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">DeepL</span>
          </div>
          <p className="text-xs text-zinc-500 bg-white/[0.03] rounded-xl px-3 py-2 border border-zinc-800/50 italic leading-relaxed">{block.translatedText}</p>
        </div>
      )}
    </div>
  );
}
