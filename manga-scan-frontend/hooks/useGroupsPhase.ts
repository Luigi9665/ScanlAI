import { useState, useCallback, useRef, useMemo } from "react";
import { axiosInstance } from "@/lib/axios";
import { useToast } from "@/components/ui/toast-provider"; // Aggiunto per i feedback visivi
import type { TranslationGroup, TranslationBlock, BuildGroupsResponse, PatchGroupPayload } from "@/types/groups";

// ─── Editable block fields ────────────────────────────────────────────────────

export type EditableBlockField = keyof Pick<TranslationBlock, "cleanedText" | "translatedText" | "readingOrder" | "needsReview">;

// ─── Return shape ──────────────────────────────────────────────────────────────

export interface UseGroupsPhaseReturn {
  // Loading / error
  isBuilding: boolean;
  isFetching: boolean;
  isMutating: boolean;
  buildError: string | null;
  fetchError: string | null;

  // Data
  groups: TranslationGroup[];
  /** Groups filtered to the currently selected panel */
  activePanelGroups: TranslationGroup[];
  dirtyGroupIds: Set<number>;

  // Actions
  fetchGroups: () => Promise<void>;
  buildGroups: () => Promise<void>;
  updateGroupSourceText: (groupId: number, value: string) => void;
  updateGroupNeedsReview: (groupId: number, value: boolean) => void;
  updateBlockField: (groupId: number, blockId: number, field: EditableBlockField, value: TranslationBlock[EditableBlockField]) => void;
  saveGroup: (groupId: number) => Promise<void>;
  /** Stub — merges group down into the next group in the same panel. Backend TBD. */
  mergeGroupDown: (groupId: number) => void;

  detachBlock: (blockId: number) => Promise<void>;

  savingGroupIds: Set<number>;
  saveErrors: Record<number, string>;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useGroupsPhase(chapterId: number, selectedPanelId: number): UseGroupsPhaseReturn {
  const { toast } = useToast(); // Istanziamo il toast
  const [isBuilding, setIsBuilding] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [groups, setGroups] = useState<TranslationGroup[]>([]);
  const [dirtyGroupIds, setDirtyGroupIds] = useState<Set<number>>(new Set());
  const [savingGroupIds, setSavingGroupIds] = useState<Set<number>>(new Set());
  const [isMutating, setIsMutating] = useState(false);
  const [saveErrors, setSaveErrors] = useState<Record<number, string>>({});

  // Snapshot of server state for dirty comparison
  const originalGroups = useRef<Map<number, TranslationGroup>>(new Map());

  /**
   * Flag di background refresh.
   *
   * Problema: mergeGroupDown/detachBlock chiamano fetchGroups() dopo l'operazione.
   * fetchGroups() imposta isFetching=true → GroupsPhase vede isLoading=true →
   * renderizza gli SkeletonRow smontando l'intera lista → scroll torna a 0.
   *
   * Soluzione: quando questo ref è true, fetchGroups() aggiorna lo stato dei
   * gruppi in modo silenzioso (senza mai toccare isFetching). Il DOM del
   * contenitore scroll non viene mai smontato → la posizione di scroll è
   * preservata automaticamente dal browser. isMutating=true sui bottoni
   * fornisce comunque il feedback visivo all'utente.
   */
  const isBackgroundRefresh = useRef(false);

  // ── Derived: groups for the active panel ─────────────────────────────────

  const activePanelGroups = useMemo(
    () =>
      groups
        .filter((g) => g.panelId === selectedPanelId)
        .sort((a, b) => {
          // Troviamo il blocco iniziale per ogni gruppo
          const minA = a.blocks.length > 0 ? Math.min(...a.blocks.map((bl) => bl.readingOrder)) : 99999;
          const minB = b.blocks.length > 0 ? Math.min(...b.blocks.map((bl) => bl.readingOrder)) : 99999;

          // Se hanno lo stesso readingOrder (improbabile), ordiniamo per ID come fallback
          if (minA === minB) return a.id - b.id;

          return minA - minB;
        }),
    [groups, selectedPanelId],
  );

  // ── GET: fetch groups (mount action) ─────────────────────────────────────

  const fetchGroups = useCallback(async () => {
    setFetchError(null);

    // Legge e resetta il flag atomicamente: se era true siamo in background.
    // In background NON impostiamo isFetching=true → nessun skeleton → DOM intatto.
    const silent = isBackgroundRefresh.current;
    isBackgroundRefresh.current = false;

    if (!silent) setIsFetching(true);

    try {
      const { data } = await axiosInstance.get<TranslationGroup[]>(`Translation/chapter/${chapterId}/groups-debug`);
      setGroups(data);
      setDirtyGroupIds(new Set());
      setSaveErrors({});
      const snap = new Map<number, TranslationGroup>();
      for (const g of data) snap.set(g.id, structuredClone(g));
      originalGroups.current = snap;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Errore durante il caricamento dei gruppi.";
      setFetchError(msg);
      toast({ variant: "destructive", description: msg });
    } finally {
      if (!silent) setIsFetching(false);
    }
  }, [chapterId, toast]);

  // ── POST: build groups (explicit user action only) ────────────────────────

  const buildGroups = useCallback(async () => {
    setBuildError(null);
    setIsBuilding(true);
    try {
      await axiosInstance.post<BuildGroupsResponse>(`Translation/chapter/${chapterId}/build-groups`);
      toast({ title: "Gruppi Creati", description: "I gruppi sono stati rigenerati con successo." });
      // Reload after build
      await fetchGroups();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Errore durante la creazione dei gruppi.";
      setBuildError(msg);
      toast({ variant: "destructive", description: msg });
    } finally {
      setIsBuilding(false);
    }
  }, [chapterId, fetchGroups, toast]);

  // ── Local mutation helpers ────────────────────────────────────────────────

  const markDirty = (groupId: number) => setDirtyGroupIds((prev) => new Set(prev).add(groupId));

  const updateGroupSourceText = useCallback((groupId: number, value: string) => {
    setGroups((prev) => prev.map((g) => (g.id !== groupId ? g : { ...g, sourceText: value })));
    markDirty(groupId);
  }, []);

  const updateGroupNeedsReview = useCallback((groupId: number, value: boolean) => {
    setGroups((prev) => prev.map((g) => (g.id !== groupId ? g : { ...g, needsReview: value })));
    markDirty(groupId);
  }, []);

  const updateBlockField = useCallback((groupId: number, blockId: number, field: EditableBlockField, value: TranslationBlock[EditableBlockField]) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              blocks: g.blocks.map((b) => (b.id !== blockId ? b : { ...b, [field]: value })),
            },
      ),
    );
    markDirty(groupId);
  }, []);

  // ── Merge stub ────────────────────────────────────────────────────────────

  const mergeGroupDown = useCallback(
    async (groupId: number) => {
      // FE3: guard — refuse to overwrite unsaved edits silently
      if (dirtyGroupIds.size > 0) {
        toast({ variant: "destructive", description: "Salva le modifiche non salvate prima di unire i gruppi." });
        return;
      }

      try {
        setIsMutating(true);
        await axiosInstance.post(`Translation/groups-debug/${groupId}/merge-down`);
        toast({ description: "Gruppi uniti con successo. Ricorda di salvare il nuovo testo." });
        // Background refresh: isFetching non viene mai impostato a true,
        // il DOM della lista non si smonta e lo scroll rimane invariato.
        isBackgroundRefresh.current = true;
        await fetchGroups();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Errore durante il merge.";
        toast({ variant: "destructive", description: msg });
      } finally {
        setIsMutating(false);
      }
    },
    [dirtyGroupIds, fetchGroups, toast],
  );

  // ── Detach block ──────────────────────────────────────────────────────────

  const detachBlock = useCallback(
    async (blockId: number) => {
      // FE3: guard — refuse to overwrite unsaved edits silently
      if (dirtyGroupIds.size > 0) {
        toast({ variant: "destructive", description: "Salva le modifiche non salvate prima di scollegare un blocco." });
        return;
      }

      try {
        setIsMutating(true);
        await axiosInstance.post(`Translation/blocks/${blockId}/detach`);
        toast({ description: "Blocco scollegato con successo in un nuovo gruppo." });
        // Background refresh: nessun skeleton, scroll preservato.
        isBackgroundRefresh.current = true;
        await fetchGroups();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Errore durante lo scollegamento.";
        toast({ variant: "destructive", description: msg });
      } finally {
        setIsMutating(false);
      }
    },
    [dirtyGroupIds, fetchGroups, toast],
  );

  // ── PATCH: save a single group ────────────────────────────────────────────

  const saveGroup = useCallback(
    async (groupId: number) => {
      const group = groups.find((g) => g.id === groupId);
      if (!group) return;

      setSaveErrors((prev) => {
        const next = { ...prev };
        delete next[groupId];
        return next;
      });
      setSavingGroupIds((prev) => new Set(prev).add(groupId));

      const payload: PatchGroupPayload = {
        id: group.id,
        sourceText: group.sourceText,
        needsReview: group.needsReview,
        blocks: group.blocks.map((b) => ({
          id: b.id,
          readingOrder: b.readingOrder,
          needsReview: b.needsReview,
          cleanedText: b.cleanedText,
          translatedText: b.translatedText,
          textType: b.textType,
        })),
      };

      try {
        await axiosInstance.patch(`Translation/groups-debug/${groupId}`, payload);
        toast({ description: "Gruppo salvato correttamente." });

        originalGroups.current.set(groupId, structuredClone(group));
        setDirtyGroupIds((prev) => {
          const next = new Set(prev);
          next.delete(groupId);
          return next;
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Errore durante il salvataggio.";
        setSaveErrors((prev) => ({ ...prev, [groupId]: msg }));
        toast({ variant: "destructive", description: "Impossibile salvare il gruppo." });
      } finally {
        setSavingGroupIds((prev) => {
          const next = new Set(prev);
          next.delete(groupId);
          return next;
        });
      }
    },
    [groups, toast],
  );

  return {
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
    updateGroupSourceText,
    updateGroupNeedsReview,
    updateBlockField,
    saveGroup,
    mergeGroupDown,
    detachBlock,
    savingGroupIds,
    saveErrors,
  };
}
