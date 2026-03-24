"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { axiosInstance } from "@/lib/axios";
import { isAxiosError } from "axios";
import { ChapterPanelWithTextDto, TextKind } from "@/types/models";
import { Loader2, AlertTriangle, BookOpen } from "lucide-react";
import { useToast } from "@/components/ui/toast-provider";

import { RevisionHeader, RevisionPhase } from "@/components/revision/revision-header";
import { PanelNavigator, PanelNavigatorHandle } from "@/components/revision/panel-navigator";
import { TextPhase } from "@/components/revision/text-phase";
import { WatermarkPhase } from "@/components/revision/watermark-phase";
import { WatermarkState } from "@/components/revision/watermark-editor";
import { GlossaryPanel } from "@/components/revision/glossary-panel";
import { PipelineProgressModal } from "@/components/pipeline-modal/PipelineProgressModal";
import { GroupsPhase } from "@/components/groups/GroupsPhase";

export default function RevisionPage() {
  const router = useRouter();
  const params = useParams();
  const chapterId = Number(params.id);
  const { toast } = useToast();

  const [panels, setPanels] = useState<ChapterPanelWithTextDto[]>([]);
  const [watermarks, setWatermarks] = useState<WatermarkState[]>([]);
  const [credits, setCredits] = useState<WatermarkState[]>([]);

  const [refreshGroupsTrigger, setRefreshGroupsTrigger] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedPanelIndex, setSelectedPanelIndex] = useState(0);
  const [phase, setPhase] = useState<RevisionPhase>("text");
  const [zoom, setZoom] = useState(1);
  const [showGlossary, setShowGlossary] = useState(false);

  /** Ref al PanelNavigator per azionare scrollToBlock dalla TextPhase */
  const navigatorRef = useRef<PanelNavigatorHandle>(null);

  // --- STATO DEL NUOVO MODALE SIGNALR ---
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    currentAction: string;
  }>({
    isOpen: false,
    currentAction: "",
  });

  const fetchPanels = async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const res = await axiosInstance.get<ChapterPanelWithTextDto[]>(`/Chapters/${chapterId}/textblocks`);
      setPanels(res.data);
      setSelectedPanelIndex(0);
      setWatermarks(
        res.data.map((p) => ({
          panelId: p.panelId,
          x: p.watermarkX,
          y: p.watermarkY,
          width: p.watermarkWidth,
          height: p.watermarkHeight,
          isConfirmed: p.isWatermarkConfirmed,
        })),
      );
      setCredits(
        res.data.map((p) => ({
          panelId: p.panelId,
          x: p.creditsX ?? null,
          y: p.creditsY ?? null,
          width: p.creditsWidth ?? 836,
          height: p.creditsHeight ?? 783,
          isConfirmed: p.isCreditsConfirmed ?? false,
        })),
      );
    } catch {
      setErrorMessage("Impossibile caricare i dati del capitolo.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!Number.isNaN(chapterId)) fetchPanels();
  }, [chapterId]);

  // --- Gestione Modifiche Testi (Fase 1) ---
  const handleChangeOriginalText = (pIdx: number, bId: number, val: string) =>
    setPanels((prev) =>
      prev.map((p, i) =>
        i !== pIdx
          ? p
          : {
              ...p,
              textBlocks: p.textBlocks.map((tb) => (tb.id === bId ? { ...tb, originalText: val } : tb)),
            },
      ),
    );

  const handleChangeType = (pIdx: number, bId: number, val: TextKind) =>
    setPanels((prev) =>
      prev.map((p, i) =>
        i !== pIdx
          ? p
          : {
              ...p,
              textBlocks: p.textBlocks.map((tb) => (tb.id === bId ? { ...tb, textType: val, isItalic: val === "thought", isBold: val === "narration" } : tb)),
            },
      ),
    );

  const handleChangeColor = (panelIndex: number, blockId: number, hexColor: string, gradientStartHex?: string | null, gradientEndHex?: string | null) => {
    setPanels((prev) =>
      prev.map((p, i) =>
        i !== panelIndex
          ? p
          : {
              ...p,
              textBlocks: p.textBlocks.map((tb) =>
                tb.id === blockId
                  ? {
                      ...tb,
                      hexColor: hexColor,
                      gradientStartHex: gradientStartHex || null,
                      gradientEndHex: gradientEndHex || null,
                    }
                  : tb,
              ),
            },
      ),
    );
  };

  const handleChangeOutline = (pIdx: number, bId: number, val: boolean) =>
    setPanels((prev) =>
      prev.map((p, i) => (i !== pIdx ? p : { ...p, textBlocks: p.textBlocks.map((tb) => (tb.id === bId ? { ...tb, hasOutline: val } : tb)) })),
    );

  const handleSaveText = async () => {
    try {
      setIsSaving(true);
      const payload = panels.flatMap((p) =>
        p.textBlocks.map((tb) => ({
          id: tb.id,
          originalText: tb.originalText,
          textType: tb.textType,
          hexColor: tb.hexColor,
          gradientStartHex: tb.gradientStartHex, // AGGIUNTO PER I GRADIENTI
          gradientEndHex: tb.gradientEndHex, // AGGIUNTO PER I GRADIENTI
          isItalic: tb.isItalic,
          isBold: tb.isBold,
          hasOutline: tb.hasOutline,
        })),
      );
      await axiosInstance.patch(`/Chapters/${chapterId}/textblocks`, payload);
      toast({ title: "Salvataggio", description: "Testi e stili salvati correttamente.", variant: "default" });
    } catch {
      toast({ description: "Errore salvataggio testi.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    try {
      setIsSaving(true);
      await axiosInstance.delete(`/Chapters/${chapterId}/textblocks`);
      toast({ description: "Blocchi di testo resettati." });
      await fetchPanels();
    } catch {
      toast({ description: "Errore reset.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  // --- Gestione Watermark (Fase 2) ---
  const handleWatermarkDragResize = (pid: number, f: keyof Omit<WatermarkState, "panelId" | "isConfirmed">, v: number) =>
    setWatermarks((prev) => prev.map((wm) => (wm.panelId !== pid ? wm : { ...wm, [f]: v })));
  const handleConfirmWatermark = (pid: number) => setWatermarks((prev) => prev.map((wm) => (wm.panelId !== pid ? wm : { ...wm, isConfirmed: true })));
  const handleClearWatermark = (pid: number) =>
    setWatermarks((prev) => prev.map((wm) => (wm.panelId !== pid ? wm : { ...wm, x: null, y: null, width: null, height: null, isConfirmed: true })));
  const handleRevokeWatermark = (pid: number) => setWatermarks((prev) => prev.map((wm) => (wm.panelId !== pid ? wm : { ...wm, isConfirmed: false })));

  const handleSaveWatermarks = async () => {
    try {
      setIsSaving(true);
      const payload = watermarks.map((wm) => ({
        panelId: wm.panelId,
        watermarkX: wm.x,
        watermarkY: wm.y,
        watermarkWidth: wm.width,
        watermarkHeight: wm.height,
        isConfirmed: wm.isConfirmed,
      }));
      await axiosInstance.patch(`/Chapters/${chapterId}/watermarks`, payload);
      toast({ description: "Loghi salvati correttamente." });
    } catch {
      toast({ description: "Errore salvataggio loghi.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  // --- Gestione Crediti (Fase 4) ---
  const handleCreditsDragResize = (pid: number, f: keyof Omit<WatermarkState, "panelId" | "isConfirmed">, v: number) =>
    setCredits((prev) => prev.map((c) => (c.panelId !== pid ? c : { ...c, [f]: v })));
  const handleConfirmCredits = (pid: number) => setCredits((prev) => prev.map((c) => (c.panelId !== pid ? c : { ...c, isConfirmed: true })));
  const handleClearCredits = (pid: number) => setCredits((prev) => prev.map((c) => (c.panelId !== pid ? c : { ...c, x: null, y: null, isConfirmed: true })));
  const handleRevokeCredits = (pid: number) => setCredits((prev) => prev.map((c) => (c.panelId !== pid ? c : { ...c, isConfirmed: false })));

  const handleSaveCredits = async () => {
    try {
      setIsSaving(true);
      const payload = credits.map((c) => ({
        panelId: c.panelId,
        creditsX: c.x,
        creditsY: c.y,
        creditsWidth: c.width,
        creditsHeight: c.height,
        isConfirmed: c.isConfirmed,
      }));
      await axiosInstance.patch(`/Chapters/${chapterId}/credits`, payload);
      toast({ description: "Poster Crediti salvati." });
    } catch {
      toast({ description: "Errore salvataggio crediti.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  // --- Azione Finale (Sostituita la vecchia ExecutePipeline) ---
  const handleInitiateCompletion = async () => {
    const allWMConfirmed = watermarks.every((wm) => wm.isConfirmed);
    if (!allWMConfirmed) {
      toast({ variant: "destructive", description: "Completa la fase loghi: conferma ogni pannello prima di procedere." });
      return;
    }

    // Invece di far partire traduzione/typesetting, notifichiamo l'utente e reindirizziamo
    // Le fasi successive verranno avviate manualmente dalla Dashboard (o tramite bottoni futuri).
    toast({
      title: "Revisione Terminata",
      description: "Tutte le fasi manuali sono state completate.",
    });
    router.push("/dashboard");
  };

  // --- Azione: Avvio Traduzione DeepL ---
  const handleProceedToTranslation = async () => {
    try {
      setModalConfig({
        isOpen: true,
        currentAction: "Traduzione Testi (DeepL)",
      });
      await axiosInstance.post(`Translation/chapter/${chapterId}`);
    } catch {
      toast({ variant: "destructive", description: "Impossibile avviare la traduzione." });
      setModalConfig({ isOpen: false, currentAction: "" });
    }
  };

  // --- AZIONE: Avvio Cleaner ---
  const handleProceedToCleaner = async () => {
    try {
      setModalConfig({
        isOpen: true,
        currentAction: "Pulizia Immagini (Inpainting)", // La parola "Pulizi" assicura che il modale mostri la fase giusta
      });
      await axiosInstance.post(`/Pipeline/chapter/${chapterId}/clean`);
    } catch {
      toast({ variant: "destructive", description: "Impossibile avviare il Cleaner." });
      setModalConfig({ isOpen: false, currentAction: "" });
    }
  };

  // --- AZIONE: Avvio Typesetter ---
  const handleProceedToTypesetter = async () => {
    try {
      setModalConfig({
        isOpen: true,
        currentAction: "Typesetting Testi", // La parola "Typeset" triggera isTypesettingOnly nel modale
      });
      await axiosInstance.post(`/Pipeline/chapter/${chapterId}/typeset`);
    } catch {
      toast({ variant: "destructive", description: "Impossibile avviare il Typesetting." });
      setModalConfig({ isOpen: false, currentAction: "" });
    }
  };

  // --- Chiusura Modale e Reindirizzamento ---
  const handleCloseModal = () => {
    // 1. Salviamo l'azione che stiamo chiudendo prima di resettare lo stato
    const finishedAction = modalConfig.currentAction.toLowerCase();

    // 2. Resettiamo il modale
    setModalConfig({ isOpen: false, currentAction: "" });

    // 3. Ricarichiamo i dati di base (testi, etc.)
    fetchPanels();
    setRefreshGroupsTrigger((prev) => prev + 1);

    // 4. NUOVA LOGICA: Se stavamo facendo il Cleaner, andiamo alla dashboard!
    if (finishedAction.includes("pulizi") || finishedAction.includes("clean")) {
      toast({
        title: "Pulizia Completata",
        description: "Il capitolo è pronto per il typesetting.",
      });
      // IMPORTANTE: router.push naviga verso la dashboard
      router.push("/dashboard");
    }
  };

  const currentPanel = panels[selectedPanelIndex];
  const activeBoxState = phase === "watermark" ? watermarks[selectedPanelIndex] : phase === "credits" ? credits[selectedPanelIndex] : undefined;
  const activeBoxHandler = phase === "watermark" ? handleWatermarkDragResize : phase === "credits" ? handleCreditsDragResize : undefined;

  const confirmedWatermarksCount = watermarks.filter((w) => w.isConfirmed).length;
  const confirmedCreditsCount = credits.filter((c) => c.isConfirmed && c.x !== null).length;

  return (
    <div className="min-h-screen bg-gradient-to-b from-black via-zinc-950 to-black text-white">
      {/* Linea arancione decorativa */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-orange-500 to-transparent" />

      {/* ── Header sticky con glassmorphism ───────────────────────────────── */}
      <div className="sticky top-0 z-40 bg-black/85 backdrop-blur-xl border-b border-zinc-800/50 shadow-[0_4px_30px_rgba(0,0,0,0.6)]">
        <div className="max-w-[1600px] mx-auto px-6 md:px-12 py-4">
          <RevisionHeader
            chapterId={chapterId}
            phase={phase}
            isSaving={isSaving}
            isCompleting={false}
            allWatermarksConfirmed={watermarks.length > 0 && confirmedWatermarksCount === watermarks.length}
            allCreditsConfirmed={true}
            onPhaseChange={setPhase}
            onSaveText={handleSaveText}
            onSaveWatermarks={handleSaveWatermarks}
            onSaveCredits={handleSaveCredits}
            onReset={handleReset}
            onCompleteRevision={handleInitiateCompletion}
          />
        </div>
      </div>

      {/* --- INSERIMENTO MODALE SIGNALR --- */}
      <PipelineProgressModal isOpen={modalConfig.isOpen} chapterId={chapterId} currentAction={modalConfig.currentAction} onClose={handleCloseModal} />

      <div className="max-w-[1600px] mx-auto px-6 md:px-12 py-8 flex flex-col gap-6">
        {errorMessage && (
          <div className="flex items-center gap-3 border border-red-900/50 bg-red-950/30 text-red-300 px-4 py-3 rounded-xl text-sm font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {errorMessage}
          </div>
        )}

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-32 gap-4 text-zinc-600">
            <div className="relative">
              <BookOpen className="h-12 w-12 text-zinc-800" />
              <Loader2 className="h-5 w-5 animate-spin text-orange-500 absolute -bottom-1 -right-1" />
            </div>
            <p className="text-sm font-medium">Caricamento pannelli…</p>
          </div>
        ) : panels.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/50">
            <BookOpen className="w-10 h-10 text-zinc-700" />
            <p className="text-zinc-500 text-sm">Nessun blocco di testo trovato per questo capitolo.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-6">
            {/* Navigatore Immagini (Sinistra) */}
            <PanelNavigator
              ref={navigatorRef}
              pageNumber={currentPanel.pageNumber}
              imagePath={`${currentPanel.originalImagePath}?v=${currentPanel.panelId}`}
              currentIndex={selectedPanelIndex}
              totalPanels={panels.length}
              showConfirmedBadge={activeBoxState?.isConfirmed}
              onPrev={() => {
                setSelectedPanelIndex((i) => Math.max(0, i - 1));
                setZoom(1);
              }}
              onNext={() => {
                setSelectedPanelIndex((i) => Math.min(panels.length - 1, i + 1));
                setZoom(1);
              }}
              zoom={zoom}
              onZoomChange={setZoom}
              phase={phase}
              watermark={activeBoxState}
              onWatermarkChange={activeBoxHandler}
            />

            {/* Fasi (Destra) */}
            {phase === "text" && (
              <div className="flex flex-col gap-4 min-w-0">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowGlossary(!showGlossary)}
                    className="inline-flex items-center gap-2 h-9 px-3 text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl transition-all duration-200"
                  >
                    {showGlossary ? "Chiudi Glossario" : "Apri Glossario"}
                  </button>
                </div>
                <div
                  className={`grid transition-all duration-500 ease-in-out gap-4 ${showGlossary ? "grid-cols-1 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" : "grid-cols-1"}`}
                >
                  <div className="transition-all duration-500 w-full min-w-0">
                    <TextPhase
                      textBlocks={currentPanel.textBlocks}
                      panelIndex={selectedPanelIndex}
                      onChangeText={handleChangeOriginalText}
                      onChangeType={handleChangeType}
                      onChangeColor={handleChangeColor}
                      onChangeOutline={handleChangeOutline}
                      onFocusBlock={(x1, y1, x2, y2) => navigatorRef.current?.scrollToBlock(x1, y1, x2, y2)}
                    />
                  </div>
                  <div
                    className={`transition-all duration-500 overflow-hidden ${showGlossary ? "max-h-[1000px] opacity-100 scale-100" : "max-h-0 opacity-0 scale-95"}`}
                  >
                    <GlossaryPanel seriesId={currentPanel.seriesId} />
                  </div>
                </div>
              </div>
            )}

            {phase === "watermark" && watermarks[selectedPanelIndex] && (
              <div className="w-full xl:max-w-md ml-auto">
                <WatermarkPhase
                  title="Logo Piccolo (In-Line)"
                  watermark={watermarks[selectedPanelIndex]}
                  confirmedCount={confirmedWatermarksCount}
                  totalCount={watermarks.length}
                  onConfirm={handleConfirmWatermark}
                  onClear={handleClearWatermark}
                  onRevoke={handleRevokeWatermark}
                />
              </div>
            )}

            {/* --- FASE GROUPS --- */}
            {phase === "groups" && (
              <GroupsPhase
                chapterId={chapterId}
                selectedPanelId={panels[selectedPanelIndex]?.panelId}
                refreshTrigger={refreshGroupsTrigger}
                onProceedToTranslation={handleProceedToTranslation}
                onProceedToCleaner={handleProceedToCleaner}
              />
            )}

            {phase === "credits" && credits[selectedPanelIndex] && (
              <div className="w-full xl:max-w-md ml-auto">
                <WatermarkPhase
                  title={`Poster Crediti (Inseriti: ${confirmedCreditsCount})`}
                  watermark={credits[selectedPanelIndex]}
                  confirmedCount={confirmedCreditsCount}
                  totalCount={credits.length}
                  onConfirm={handleConfirmCredits}
                  onClear={handleClearCredits}
                  onRevoke={handleRevokeCredits}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
