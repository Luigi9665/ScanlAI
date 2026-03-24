"use client";

import { useState } from "react";
import { AlertCircle, Save, Loader2, ChevronDown, ChevronUp, Languages, CheckCircle2, Sparkles } from "lucide-react";
import type { TranslationGroup, TranslationBlock } from "@/types/groups";
import { TextBlockItem } from "./TextBlockItem";

// ─── Props ────────────────────────────────────────────────────────────────────

interface TranslationGroupCardProps {
  group: TranslationGroup;
  isDirty: boolean;
  isSaving: boolean;
  saveError?: string;
  onUpdateSourceText: (groupId: number, value: string) => void;
  onUpdateNeedsReview: (groupId: number, value: boolean) => void;
  onUpdateBlockField: <K extends keyof Pick<TranslationBlock, "cleanedText" | "readingOrder" | "needsReview">>(
    groupId: number,
    blockId: number,
    field: K,
    value: TranslationBlock[K],
  ) => void;
  onSave: (groupId: number) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function TranslationGroupCard({
  group,
  isDirty,
  isSaving,
  saveError,
  onUpdateSourceText,
  onUpdateNeedsReview,
  onUpdateBlockField,
  onSave,
}: TranslationGroupCardProps) {
  const [blocksExpanded, setBlocksExpanded] = useState(true);
  const reviewBlocksCount = group.blocks.filter((b) => b.needsReview).length;

  // Sort blocks by readingOrder for display
  const sortedBlocks = [...group.blocks].sort((a, b) => a.readingOrder - b.readingOrder);

  // ── Handlers forwarded down to TextBlockItem ──────────────────────────────

  const handleBlockCleanedText = (blockId: number, value: string) => onUpdateBlockField(group.id, blockId, "cleanedText", value);

  const handleBlockNeedsReview = (blockId: number, value: boolean) => onUpdateBlockField(group.id, blockId, "needsReview", value);

  const handleBlockReadingOrder = (blockId: number, value: number) => onUpdateBlockField(group.id, blockId, "readingOrder", value);

  // ── Border / accent styles based on review state ──────────────────────────

  const needsReviewStyle = group.needsReview
    ? "border-orange-500/40 shadow-[0_0_0_1px_rgba(249,115,22,0.15),0_4px_24px_rgba(0,0,0,0.5)]"
    : isDirty
      ? "border-amber-500/30"
      : "border-zinc-800/60 hover:border-zinc-700/80";

  return (
    <div
      className={`relative flex flex-col rounded-2xl border transition-all duration-300 overflow-hidden ${needsReviewStyle}`}
      style={{
        background: "linear-gradient(160deg, #18181b 0%, #09090b 100%)",
      }}
    >
      {/* ── Top accent line ────────────────────────────────────────────────── */}
      <div
        className={`h-px w-full transition-all duration-300 ${
          group.needsReview
            ? "bg-gradient-to-r from-transparent via-orange-500/60 to-transparent"
            : isDirty
              ? "bg-gradient-to-r from-transparent via-amber-500/40 to-transparent"
              : "bg-gradient-to-r from-transparent via-zinc-700/40 to-transparent"
        }`}
      />

      {/* ── Card header ────────────────────────────────────────────────────── */}
      <div className="flex items-start gap-3 px-4 pt-4 pb-3">
        {/* Group icon */}
        <div
          className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 border transition-all duration-300 ${
            group.needsReview ? "bg-orange-500/10 border-orange-500/25 text-orange-400" : "bg-zinc-900 border-zinc-800 text-zinc-500"
          }`}
        >
          <Languages className="w-4 h-4" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Gruppo #{group.id}</span>

            {/* Block count */}
            <span className="text-[10px] font-semibold text-zinc-700 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded-md tabular-nums">
              {group.blocks.length} blocchi
            </span>

            {/* Review blocks indicator */}
            {reviewBlocksCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-400 bg-orange-500/10 border border-orange-500/20 px-1.5 py-0.5 rounded-md">
                <AlertCircle className="w-2.5 h-2.5 flex-shrink-0" />
                {reviewBlocksCount} da rivedere
              </span>
            )}

            {/* Dirty indicator */}
            {isDirty && !isSaving && <span className="text-[10px] font-bold text-amber-400 ml-auto flex-shrink-0">● modificato</span>}
          </div>
        </div>

        {/* needsReview group toggle */}
        <button
          type="button"
          onClick={() => onUpdateNeedsReview(group.id, !group.needsReview)}
          title={group.needsReview ? "Rimuovi flag revisione gruppo" : "Segna gruppo come da rivedere"}
          aria-label="Toggle needsReview gruppo"
          aria-pressed={group.needsReview}
          className={`flex items-center gap-1.5 h-7 px-2.5 rounded-xl text-[11px] font-bold border transition-all duration-200 flex-shrink-0 ${
            group.needsReview
              ? "bg-orange-500/15 border-orange-500/35 text-orange-400 hover:bg-orange-500/25"
              : "bg-zinc-900 border-zinc-800 text-zinc-600 hover:text-white hover:border-zinc-700"
          }`}
        >
          <AlertCircle className="w-3 h-3 flex-shrink-0" />
          Review
        </button>
      </div>

      {/* ── Source text editor ─────────────────────────────────────────────── */}
      <div className="px-4 pb-3 flex flex-col gap-1.5">
        <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Testo sorgente</label>
        <textarea
          value={group.sourceText ?? ""}
          onChange={(e) => onUpdateSourceText(group.id, e.target.value)}
          rows={3}
          placeholder="Nessun testo sorgente…"
          className="w-full resize-none text-sm bg-zinc-900/80 border border-zinc-800/80 focus:border-orange-500/40 text-zinc-200 placeholder-zinc-700 rounded-xl px-3 py-2.5 outline-none transition-all duration-200"
          style={{ scrollbarWidth: "thin", scrollbarColor: "#3f3f46 transparent" }}
        />
      </div>

      {/* ── Translated text (read-only preview) ───────────────────────────── */}
      <div className="px-4 pb-3 flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3 h-3 text-zinc-600" />
          <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Traduzione DeepL</label>
        </div>
        {group.translatedText ? (
          <p className="text-sm text-zinc-400 bg-zinc-900/50 border border-zinc-800/50 rounded-xl px-3 py-2.5 italic leading-relaxed">{group.translatedText}</p>
        ) : (
          <div className="flex items-center gap-2 text-xs text-zinc-700 bg-zinc-900/30 border border-dashed border-zinc-800/50 rounded-xl px-3 py-2.5">
            <Languages className="w-3.5 h-3.5 flex-shrink-0" />
            Traduzione non ancora disponibile
          </div>
        )}
      </div>

      {/* ── Blocks section ────────────────────────────────────────────────── */}
      <div className="px-4 pb-3 flex flex-col gap-2">
        {/* Blocks section header + collapse toggle */}
        <button
          type="button"
          onClick={() => setBlocksExpanded((v) => !v)}
          className="flex items-center justify-between w-full group/toggle"
          aria-expanded={blocksExpanded}
        >
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600 group-hover/toggle:text-zinc-400 transition-colors">
            Blocchi ({sortedBlocks.length})
          </span>
          {blocksExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-zinc-700 group-hover/toggle:text-zinc-400 transition-colors" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-zinc-700 group-hover/toggle:text-zinc-400 transition-colors" />
          )}
        </button>

        {/* Block list */}
        {blocksExpanded && (
          <div className="flex flex-col gap-1.5">
            {sortedBlocks.length === 0 ? (
              <p className="text-xs text-zinc-700 text-center py-4">Nessun blocco assegnato a questo gruppo.</p>
            ) : (
              sortedBlocks.map((block, idx) => (
                <TextBlockItem
                  key={block.id}
                  block={block}
                  isFirst={idx === 0}
                  isLast={idx === sortedBlocks.length - 1}
                  onChangeCleanedText={handleBlockCleanedText}
                  onChangeNeedsReview={handleBlockNeedsReview}
                  onChangeReadingOrder={handleBlockReadingOrder}
                />
              ))
            )}
          </div>
        )}
      </div>

      {/* ── Save error banner ─────────────────────────────────────────────── */}
      {saveError && (
        <div className="mx-4 mb-3 flex items-start gap-2 bg-red-950/40 border border-red-900/50 rounded-xl px-3 py-2.5">
          <AlertCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-red-300 leading-relaxed">{saveError}</p>
        </div>
      )}

      {/* ── Footer: save button (only when dirty) ─────────────────────────── */}
      {(isDirty || saveError) && (
        <div className="px-4 pb-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onSave(group.id)}
            disabled={isSaving}
            title="Salva le modifiche a questo gruppo"
            aria-label="Salva gruppo"
            className={`inline-flex items-center gap-2 h-9 px-4 rounded-xl text-sm font-bold transition-all duration-200 ${
              isSaving
                ? "bg-zinc-800 border border-zinc-700 text-zinc-500 cursor-wait"
                : "bg-orange-500 hover:bg-orange-400 text-black shadow-md shadow-orange-500/20 hover:shadow-orange-500/40"
            }`}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin flex-shrink-0" />
                Salvataggio…
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 flex-shrink-0" />
                Salva Gruppo
              </>
            )}
          </button>
        </div>
      )}

      {/* Saved confirmation flash — shown briefly after a successful save */}
      {!isDirty && !saveError && !isSaving && group.blocks.length > 0 && (
        <div className="px-4 pb-3 flex items-center justify-end">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-green-600">
            <CheckCircle2 className="w-3 h-3" />
            Salvato
          </span>
        </div>
      )}
    </div>
  );
}
