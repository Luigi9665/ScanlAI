"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, AlertTriangle, Layers, RefreshCw, Wand2, BookOpen } from "lucide-react";
import { useGroupsPhase } from "@/hooks/useGroupsPhase";
import { TranslationGroupRow } from "./TranslationGroupRow";
import type { TranslationBlock } from "@/types/groups";
import type { EditableBlockField } from "@/hooks/useGroupsPhase";

// ─── Rebuild confirm dialog ───────────────────────────────────────────────────

function RebuildConfirmDialog({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 max-w-sm w-full shadow-2xl shadow-black/60 flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-4 h-4 text-orange-400" />
          </div>
          <div>
            <p className="text-sm font-black text-white mb-1">Ricreare i gruppi?</p>
            <p className="text-xs text-zinc-500 leading-relaxed">
              I gruppi esistenti verranno <span className="text-white font-semibold">eliminati e rigenerati</span> dal backend. Le modifiche non salvate
              andranno perse.
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-8 px-3 text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl transition-all duration-150"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-8 px-3 text-xs font-bold text-black bg-orange-500 hover:bg-orange-400 rounded-xl transition-all duration-150"
          >
            Sì, ricrea
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Skeleton row ─────────────────────────────────────────────────────────────

function SkeletonRow() {
  return (
    <div className="rounded-xl border border-zinc-800/50 overflow-hidden animate-pulse">
      <div className="h-9 bg-zinc-900/80 border-b border-zinc-800/50" />
      <div className="p-3 flex flex-col gap-2.5">
        {[1, 2].map((i) => (
          <div key={i} className="grid grid-cols-2 gap-2">
            <div className="h-14 bg-zinc-900 rounded-lg" />
            <div className="h-14 bg-zinc-900 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface GroupsPhaseProps {
  chapterId: number;
  selectedPanelId: number;
  refreshTrigger?: number; // <--- NUOVO
  onProceedToTranslation?: () => void;
  onProceedToCleaner?: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function GroupsPhase({ chapterId, selectedPanelId, refreshTrigger, onProceedToTranslation, onProceedToCleaner }: GroupsPhaseProps) {
  const {
    isBuilding,
    isFetching,
    isMutating,
    buildError,
    fetchError,
    groups,
    activePanelGroups,
    dirtyGroupIds,
    fetchGroups,
    buildGroups,
    updateGroupNeedsReview,
    updateBlockField,
    saveGroup,
    mergeGroupDown,
    detachBlock,
    savingGroupIds,
    saveErrors,
  } = useGroupsPhase(chapterId, selectedPanelId);

  const [showRebuildConfirm, setShowRebuildConfirm] = useState(false);

  /**
   * Ref al contenitore scrollabile della lista gruppi.
   *
   * Il background refresh (isBackgroundRefresh.current=true nel hook) garantisce
   * che isFetching non scatti mai durante merge/detach, quindi il contenitore
   * non viene smontato e lo scroll è preservato automaticamente dal browser.
   * Questo ref è qui come safety net: se in futuro un refactoring reintrodusse
   * lo smontaggio, sarebbe sufficiente leggere savedScrollTop.current prima del
   * fetch e riscriverlo in un useLayoutEffect dopo setGroups().
   */
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Mount: GET only o quando viene triggerato dall'esterno (es. modale chiuso)
  useEffect(() => {
    fetchGroups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapterId, refreshTrigger]);

  // isLoading=true SOLO per il primo fetch (isFetching) o per buildGroups (isBuilding).
  // I re-fetch successivi a merge/detach avvengono in background (isFetching rimane false)
  // → mai skeleton → zero layout shift → posizione di scroll preservata.
  const isLoading = isBuilding || isFetching;
  const error = buildError || fetchError;

  // Counts for status bar
  const reviewGroupsCount = activePanelGroups.filter((g) => g.needsReview).length;
  const dirtyInPanelCount = activePanelGroups.filter((g) => dirtyGroupIds.has(g.id)).length;

  // ── Loading ───────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-xs text-zinc-600 pb-1">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-500" />
          {isBuilding ? "Generazione gruppi…" : "Caricamento gruppi…"}
        </div>
        {[1, 2, 3].map((i) => (
          <SkeletonRow key={i} />
        ))}
      </div>
    );
  }

  // ── Error ─────────────────────────────────────────────────────────────────

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-14">
        <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
          <AlertTriangle className="w-5 h-5 text-red-400" />
        </div>
        <p className="text-sm font-bold text-white">Errore caricamento</p>
        <p className="text-xs text-zinc-500 text-center max-w-xs">{error}</p>
        <button
          type="button"
          onClick={fetchGroups}
          className="inline-flex items-center gap-2 h-9 px-4 text-sm font-bold bg-orange-500 hover:bg-orange-400 text-black rounded-xl transition-all duration-200"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Riprova
        </button>
      </div>
    );
  }

  // ── Empty state (no groups at all) ────────────────────────────────────────

  if (groups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-5 py-16 px-4">
        {/* Icon */}
        <div className="relative">
          <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
            <BookOpen className="w-8 h-8 text-zinc-700" />
          </div>
          <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-lg bg-orange-500/15 border border-orange-500/25 flex items-center justify-center">
            <Layers className="w-3 h-3 text-orange-400" />
          </div>
        </div>

        <div className="text-center">
          <p className="text-base font-black text-white mb-1">Nessun gruppo di traduzione</p>
          <p className="text-sm text-zinc-500 max-w-xs leading-relaxed">
            I gruppi non sono ancora stati generati per questo capitolo. Clicca il pulsante qui sotto per avviare la costruzione automatica.
          </p>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={buildGroups}
          className="inline-flex items-center gap-2.5 h-11 px-6 text-sm font-bold bg-orange-500 hover:bg-orange-400 text-black rounded-xl shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all duration-200"
        >
          <Wand2 className="w-4 h-4" />
          Genera Gruppi Automaticamente
        </button>
      </div>
    );
  }

  // ── Panel has groups but none for this specific panel ────────────────────

  if (activePanelGroups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <Layers className="w-8 h-8 text-zinc-800" />
        <p className="text-sm font-semibold text-zinc-600">Nessun gruppo per questo pannello.</p>
        <p className="text-xs text-zinc-700">I blocchi di testo potrebbero non essere stati assegnati a gruppi.</p>
      </div>
    );
  }

  // ── Main panel view ───────────────────────────────────────────────────────

  return (
    <>
      {/* Rebuild confirm dialog */}
      {showRebuildConfirm && (
        <RebuildConfirmDialog
          onConfirm={() => {
            setShowRebuildConfirm(false);
            buildGroups();
          }}
          onCancel={() => setShowRebuildConfirm(false)}
        />
      )}

      {/* Abbiamo aggiunto h-full e tolto min-w-0 che causava schiacciamento se in conflitto con la grid */}
      <div className="flex flex-col gap-3 h-full">
        {/* ── Status bar ─────────────────────────────────────────────────── */}
        <div className="flex items-center gap-2 flex-wrap pb-1 flex-shrink-0">
          {/* Group count for panel */}
          <span className="text-xs font-bold text-zinc-500">
            <span className="text-white">{activePanelGroups.length}</span> grupp{activePanelGroups.length === 1 ? "o" : "i"}
          </span>

          {/* Needs review */}
          {reviewGroupsCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-400 bg-orange-500/10 border border-orange-500/20 px-1.5 py-0.5 rounded-md">
              <AlertTriangle className="w-2.5 h-2.5" />
              {reviewGroupsCount} da rivedere
            </span>
          )}

          {/* Unsaved */}
          {dirtyInPanelCount > 0 && (
            <span className="text-[10px] font-semibold text-amber-400">
              ● {dirtyInPanelCount} non salvat{dirtyInPanelCount === 1 ? "o" : "i"}
            </span>
          )}

          {/* Spacer */}
          <div className="flex-1" />

          {/* Actions Container */}
          <div className="flex items-center gap-2">
            {/* Proceed to Translation */}
            {onProceedToTranslation && (
              <button
                type="button"
                onClick={onProceedToTranslation}
                disabled={dirtyGroupIds.size > 0}
                title={dirtyGroupIds.size > 0 ? "Salva le modifiche prima di procedere" : "Invia a DeepL per la traduzione automatica"}
                className="inline-flex items-center gap-1.5 h-7 px-3 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-black rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 shadow-sm shadow-amber-500/20"
              >
                1. Traduci
              </button>
            )}

            {/* Proceed to Cleaner & Typesetter */}
            {onProceedToCleaner && (
              <button
                type="button"
                onClick={onProceedToCleaner}
                disabled={dirtyGroupIds.size > 0}
                title={dirtyGroupIds.size > 0 ? "Salva le modifiche prima di procedere" : "Pulisci le immagini dai testi originali"}
                className="inline-flex items-center gap-1.5 h-7 px-3 text-xs font-bold bg-orange-500 hover:bg-orange-400 text-black rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 shadow-sm shadow-orange-500/20"
              >
                2. Pulisci Immagini (Cleaner) →
              </button>
            )}
          </div>

          {/* Rebuild (small, secondary) */}
          <button
            type="button"
            onClick={() => setShowRebuildConfirm(true)}
            title="Ricrea tutti i gruppi (elimina e rigenera)"
            className="inline-flex items-center gap-1.5 h-7 px-2.5 text-[10px] font-semibold text-zinc-600 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl transition-all duration-200"
          >
            <RefreshCw className="w-3 h-3 flex-shrink-0" />
            Ricrea
          </button>
        </div>

        {/* ── Group rows ─────────────────────────────────────────────────── */}
        <div
          ref={scrollContainerRef}
          id="groups-phase-scroll"
          className="flex-1 flex flex-col gap-3 overflow-y-auto pr-2 pb-4"
          style={{
            maxHeight: "clamp(300px, 75vh, 1050px)",
            scrollbarWidth: "thin",
            scrollbarColor: "#f97316 #020617",
          }}
        >
          {activePanelGroups.map((group, idx) => (
            <div key={group.id} className="flex-shrink-0">
              {/* flex-shrink-0 qui impedisce alla riga di essere "schiacciata" dal flex genitore! */}
              <TranslationGroupRow
                group={group}
                isLast={idx === activePanelGroups.length - 1}
                isDirty={dirtyGroupIds.has(group.id)}
                isSaving={savingGroupIds.has(group.id)}
                isMutating={isMutating}
                saveError={saveErrors[group.id]}
                onUpdateNeedsReview={updateGroupNeedsReview}
                onUpdateBlockField={(groupId, blockId, field, value) =>
                  updateBlockField(groupId, blockId, field as EditableBlockField, value as TranslationBlock[EditableBlockField])
                }
                onSave={saveGroup}
                onMergeDown={mergeGroupDown}
                onDetachBlock={detachBlock}
              />
            </div>
          ))}
          {/* Spaziatore finale */}
          <div className="h-4 flex-shrink-0" aria-hidden="true" />
        </div>
      </div>
    </>
  );
}
