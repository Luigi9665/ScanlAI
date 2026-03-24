// components/groups/TextBlockItem.tsx
// Renders a single editable TranslationBlock row within a TranslationGroupCard.

"use client";

import { AlertCircle, GripVertical, ChevronUp, ChevronDown } from "lucide-react";
import type { TranslationBlock } from "@/types/groups";

// ─── Text type badge metadata ──────────────────────────────────────────────────

const TEXT_TYPE_META: Record<string, { label: string; color: string }> = {
  dialogue: { label: "D", color: "bg-sky-500/15 text-sky-400 border-sky-500/20" },
  narration: { label: "N", color: "bg-violet-500/15 text-violet-400 border-violet-500/20" },
  thought: { label: "P", color: "bg-amber-500/15 text-amber-400 border-amber-500/20" },
};

// ─── Props ────────────────────────────────────────────────────────────────────

interface TextBlockItemProps {
  block: TranslationBlock;
  isFirst: boolean;
  isLast: boolean;
  onChangeCleanedText: (blockId: number, value: string) => void;
  onChangeNeedsReview: (blockId: number, value: boolean) => void;
  onChangeReadingOrder: (blockId: number, value: number) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function TextBlockItem({ block, isFirst, isLast, onChangeCleanedText, onChangeNeedsReview, onChangeReadingOrder }: TextBlockItemProps) {
  const typeMeta = TEXT_TYPE_META[block.textType] ?? {
    label: "?",
    color: "bg-zinc-800 text-zinc-500 border-zinc-700",
  };

  return (
    <div
      className={`group/block flex gap-2.5 items-start p-2.5 rounded-xl border transition-all duration-200 ${
        block.needsReview ? "bg-orange-500/5 border-orange-500/25 hover:border-orange-500/40" : "bg-zinc-900/60 border-zinc-800/60 hover:border-zinc-700/80"
      }`}
    >
      {/* ── Reading order controls ─────────────────────────────────────────── */}
      <div className="flex flex-col items-center gap-0.5 flex-shrink-0 pt-1">
        {/* Up button */}
        <button
          type="button"
          onClick={() => onChangeReadingOrder(block.id, block.readingOrder - 1)}
          disabled={isFirst}
          title="Sposta su (readingOrder -1)"
          aria-label="Sposta blocco su"
          className="w-6 h-6 flex items-center justify-center rounded-md text-zinc-600 hover:text-white hover:bg-zinc-800 disabled:opacity-20 disabled:cursor-not-allowed transition-all duration-150"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>

        {/* Order badge */}
        <span className="text-[10px] font-black tabular-nums text-zinc-600 select-none min-w-[1.25rem] text-center">{block.readingOrder}</span>

        {/* Down button */}
        <button
          type="button"
          onClick={() => onChangeReadingOrder(block.id, block.readingOrder + 1)}
          disabled={isLast}
          title="Sposta giù (readingOrder +1)"
          aria-label="Sposta blocco giù"
          className="w-6 h-6 flex items-center justify-center rounded-md text-zinc-600 hover:text-white hover:bg-zinc-800 disabled:opacity-20 disabled:cursor-not-allowed transition-all duration-150"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* ── Main content ──────────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        {/* Top meta row */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Text type badge */}
          <span className={`inline-flex items-center justify-center w-5 h-5 rounded-md text-[10px] font-black border ${typeMeta.color}`}>{typeMeta.label}</span>

          {/* Original text (read-only, collapsed) */}
          {block.originalText && <span className="text-[11px] text-zinc-600 truncate max-w-[180px] italic">&quot;{block.originalText}&quot;</span>}

          {/* Needs review toggle */}
          <button
            type="button"
            onClick={() => onChangeNeedsReview(block.id, !block.needsReview)}
            title={block.needsReview ? "Rimuovi flag revisione" : "Segna come da revisionare"}
            aria-label="Toggle needsReview"
            aria-pressed={block.needsReview}
            className={`ml-auto flex items-center gap-1 h-5 px-2 rounded-full text-[10px] font-bold border transition-all duration-200 flex-shrink-0 ${
              block.needsReview
                ? "bg-orange-500/15 border-orange-500/30 text-orange-400"
                : "bg-zinc-900 border-zinc-800 text-zinc-600 hover:border-zinc-700 hover:text-zinc-400"
            }`}
          >
            <AlertCircle className="w-2.5 h-2.5 flex-shrink-0" />
            {block.needsReview ? "Review" : "OK"}
          </button>
        </div>

        {/* Cleaned text textarea */}
        <textarea
          value={block.cleanedText ?? ""}
          onChange={(e) => onChangeCleanedText(block.id, e.target.value)}
          rows={2}
          placeholder="Testo pulito…"
          spellCheck={false}
          className={`w-full resize-none text-xs rounded-lg px-2.5 py-2 outline-none transition-all duration-200 placeholder-zinc-700 ${
            block.needsReview
              ? "bg-zinc-950 border border-orange-500/20 focus:border-orange-500/50 text-white"
              : "bg-zinc-950 border border-zinc-800/80 focus:border-orange-500/40 text-zinc-300"
          }`}
          style={{ scrollbarWidth: "thin", scrollbarColor: "#3f3f46 transparent" }}
        />
      </div>

      {/* ── Drag handle (decorative) ───────────────────────────────────────── */}
      <GripVertical className="w-3.5 h-3.5 text-zinc-800 group-hover/block:text-zinc-600 transition-colors duration-150 flex-shrink-0 mt-2" />
    </div>
  );
}
