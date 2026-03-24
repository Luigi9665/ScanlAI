"use client";

import { useState } from "react";
import { AlertCircle, Save, Loader2, Link2, ChevronDown, ChevronUp, CheckCircle2, Unlink } from "lucide-react";
import type { TranslationGroup, TranslationBlock } from "@/types/groups";
import type { EditableBlockField } from "@/hooks/useGroupsPhase";

// ─── Text type badge ──────────────────────────────────────────────────────────

const TYPE_META: Record<string, { abbr: string; cls: string }> = {
  dialogue: { abbr: "D", cls: "text-sky-400    bg-sky-500/10    border-sky-500/20" },
  narration: { abbr: "N", cls: "text-violet-400 bg-violet-500/10 border-violet-500/20" },
  thought: { abbr: "P", cls: "text-amber-400  bg-amber-500/10  border-amber-500/20" },
};

// ─── Props ────────────────────────────────────────────────────────────────────

interface TranslationGroupRowProps {
  group: TranslationGroup;
  isLast: boolean;
  isDirty: boolean;
  isSaving: boolean;
  isMutating: boolean;
  saveError?: string;
  onUpdateNeedsReview: (groupId: number, value: boolean) => void;
  onUpdateBlockField: (groupId: number, blockId: number, field: EditableBlockField, value: TranslationBlock[EditableBlockField]) => void;
  onSave: (groupId: number) => void;
  onMergeDown: (groupId: number) => void;
  onDetachBlock: (blockId: number) => void;
}

// ─── Single block row (2-col grid) ────────────────────────────────────────────

function BlockRow({
  block,
  groupId,
  isMultiple,
  isMutating,
  onUpdateBlockField,
  onDetach,
}: {
  block: TranslationBlock;
  groupId: number;
  isMultiple: boolean;
  isMutating: boolean;
  onUpdateBlockField: TranslationGroupRowProps["onUpdateBlockField"];
  onDetach: (blockId: number) => void;
}) {
  const meta = TYPE_META[block.textType] ?? {
    abbr: "?",
    cls: "text-zinc-500 bg-zinc-800 border-zinc-700",
  };

  return (
    <div className="grid grid-cols-2 gap-2 items-start">
      {/* ── Left: cleanedText ────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-1.5">
          <span className={`inline-flex items-center justify-center w-4 h-4 rounded text-[9px] font-black border ${meta.cls} flex-shrink-0`}>{meta.abbr}</span>
          <span className="text-[10px] font-semibold text-zinc-600 uppercase tracking-wider">Sorgente</span>

          {/* Area destra del titolo blocco */}
          <div className="ml-auto flex items-center gap-2">
            {/* Tasto Detach (Scollega blocco) visibile solo se ci sono più blocchi nel gruppo */}
            {isMultiple && (
              <button
                type="button"
                onClick={() => onDetach(block.id)}
                disabled={isMutating}
                title="Scollega questo blocco per formare un gruppo separato"
                className="text-zinc-600 hover:text-red-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <Unlink className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="text-[10px] text-zinc-700 tabular-nums">#{block.readingOrder}</span>
          </div>
        </div>
        <textarea
          value={block.cleanedText ?? ""}
          onChange={(e) => onUpdateBlockField(groupId, block.id, "cleanedText", e.target.value)}
          rows={2}
          placeholder="Testo pulito…"
          spellCheck={false}
          className="w-full resize-none text-xs bg-zinc-950 border border-zinc-800 hover:border-zinc-700 focus:border-orange-500/50 text-zinc-300 placeholder-zinc-700 rounded-lg px-2.5 py-2 outline-none transition-colors duration-150"
          style={{ scrollbarWidth: "thin", scrollbarColor: "#3f3f46 transparent" }}
        />
      </div>

      {/* ── Right: translatedText ────────────────────────────────────────── */}
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-zinc-600 uppercase tracking-wider">Traduzione</span>
        <textarea
          value={block.translatedText ?? ""}
          onChange={(e) => onUpdateBlockField(groupId, block.id, "translatedText", e.target.value)}
          rows={2}
          placeholder="Traduzione DeepL…"
          spellCheck={false}
          className="w-full resize-none text-xs bg-zinc-950 border border-zinc-800 hover:border-zinc-700 focus:border-orange-500/50 text-zinc-300 placeholder-zinc-700 rounded-lg px-2.5 py-2 outline-none transition-colors duration-150 italic"
          style={{ scrollbarWidth: "thin", scrollbarColor: "#3f3f46 transparent" }}
        />
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function TranslationGroupRow({
  group,
  isLast,
  isDirty,
  isSaving,
  isMutating,
  saveError,
  onUpdateNeedsReview,
  onUpdateBlockField,
  onSave,
  onMergeDown,
  onDetachBlock,
}: TranslationGroupRowProps) {
  const [expanded, setExpanded] = useState(true);

  const sortedBlocks = [...group.blocks].sort((a, b) => a.readingOrder - b.readingOrder);
  const reviewBlocksCount = group.blocks.filter((b) => b.needsReview).length;
  const isMultiple = sortedBlocks.length > 1;

  const borderClass = group.needsReview ? "border-orange-500/35" : isDirty ? "border-amber-500/25" : "border-zinc-800/70 hover:border-zinc-700/80";

  return (
    <div className={`flex flex-col rounded-xl border transition-all duration-200 overflow-hidden bg-zinc-950 ${borderClass}`}>
      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-zinc-800/60">
        {/* Collapse toggle */}
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label={expanded ? "Comprimi gruppo" : "Espandi gruppo"}
          className="w-5 h-5 flex items-center justify-center text-zinc-600 hover:text-white transition-colors"
        >
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {/* Group id */}
        <span className="text-xs font-black text-zinc-400">
          Gruppo <span className="text-white">#{group.id}</span>
        </span>

        {/* Block count */}
        <span className="text-[10px] font-semibold text-zinc-700 tabular-nums">{group.blocks.length} bl.</span>

        {/* Review badges */}
        {group.needsReview && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-400 bg-orange-500/10 border border-orange-500/20 px-1.5 py-0.5 rounded-md">
            <AlertCircle className="w-2.5 h-2.5 flex-shrink-0" />
            Rivedi
          </span>
        )}
        {reviewBlocksCount > 0 && <span className="text-[10px] text-amber-500 font-semibold">{reviewBlocksCount}↑</span>}

        {/* Dirty dot */}
        {isDirty && !isSaving && <span className="text-[10px] font-bold text-amber-400">●</span>}

        {/* Spacer */}
        <div className="flex-1" />

        {/* needsReview toggle */}
        <button
          type="button"
          onClick={() => onUpdateNeedsReview(group.id, !group.needsReview)}
          aria-pressed={group.needsReview}
          title={group.needsReview ? "Rimuovi flag revisione" : "Segna da rivedere"}
          className={`h-6 px-2 rounded-lg text-[10px] font-bold border transition-all duration-150 ${
            group.needsReview
              ? "bg-orange-500/15 border-orange-500/30 text-orange-400"
              : "bg-zinc-900 border-zinc-800 text-zinc-600 hover:text-zinc-400 hover:border-zinc-700"
          }`}
        >
          <AlertCircle className="w-2.5 h-2.5 inline mr-1" />
          Review
        </button>

        {/* Save button */}
        {(isDirty || saveError) && (
          <button
            type="button"
            onClick={() => onSave(group.id)}
            disabled={isSaving}
            aria-label="Salva gruppo"
            className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-lg text-[10px] font-bold border transition-all duration-150 ${
              isSaving ? "bg-zinc-900 border-zinc-800 text-zinc-600 cursor-wait" : "bg-orange-500 border-orange-500 text-black hover:bg-orange-400"
            }`}
          >
            {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
            {isSaving ? "…" : "Salva"}
          </button>
        )}

        {/* Saved confirm */}
        {!isDirty && !saveError && !isSaving && <CheckCircle2 className="w-3.5 h-3.5 text-zinc-700" />}
      </div>

      {/* ── Block rows ───────────────────────────────────────────────────── */}
      {expanded && (
        <div className="flex flex-col gap-0.5 px-3 py-2.5">
          {sortedBlocks.length === 0 ? (
            <p className="text-xs text-zinc-700 py-2 text-center">Nessun blocco assegnato.</p>
          ) : (
            sortedBlocks.map((block, idx) => (
              <div key={block.id}>
                <BlockRow block={block} groupId={group.id} isMultiple={isMultiple} isMutating={isMutating} onUpdateBlockField={onUpdateBlockField} onDetach={onDetachBlock} />
                {/* Divider between blocks */}
                {idx < sortedBlocks.length - 1 && <div className="h-px bg-zinc-800/40 my-2" />}
              </div>
            ))
          )}

          {/* Save error */}
          {saveError && (
            <div className="flex items-start gap-1.5 mt-2 bg-red-950/30 border border-red-900/40 rounded-lg px-2.5 py-2">
              <AlertCircle className="w-3 h-3 text-red-400 flex-shrink-0 mt-0.5" />
              <p className="text-[11px] text-red-300">{saveError}</p>
            </div>
          )}
        </div>
      )}

      {/* ── Merge down ───────────────────────────────────────────────────── */}
      {!isLast && (
        <div className="flex justify-center pb-2.5 pt-1 border-t border-zinc-800/40">
          <button
            type="button"
            onClick={() => onMergeDown(group.id)}
            disabled={isMutating}
            title="Unisci questo gruppo con il successivo"
            className="inline-flex items-center gap-1.5 h-6 px-3 rounded-lg text-[10px] font-semibold text-zinc-600 hover:text-white bg-zinc-900 border border-zinc-800/60 hover:border-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150"
          >
            <Link2 className="w-3 h-3 flex-shrink-0" />
            Unisci al gruppo successivo
          </button>
        </div>
      )}
    </div>
  );
}
