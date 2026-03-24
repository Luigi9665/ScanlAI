"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { axiosInstance } from "@/lib/axios";
import { Chapter, ChapterStatus } from "@/types/models";
import { ChapterTable } from "@/components/dashboard/chapter-table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlusCircle, Loader2, ChevronLeft, ChevronRight, GitBranch } from "lucide-react";
import { useToast } from "@/components/ui/toast-provider";
import { PipelineProgressModal } from "@/components/pipeline-modal/PipelineProgressModal";

interface PagedResult {
  items: Chapter[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [data, setData] = useState<PagedResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [currentStatus, setCurrentStatus] = useState<string>("ALL");

  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    chapterId: number;
    currentAction: string;
  }>({
    isOpen: false,
    chapterId: 0,
    currentAction: "",
  });

  const fetchChapters = async (page: number, status: string) => {
    try {
      setIsLoading(true);
      let url = `/Chapters?page=${page}&pageSize=10`;
      if (status !== "ALL") url += `&status=${status}`;
      const response = await axiosInstance.get<PagedResult>(url);
      setData(response.data);
    } catch {
      toast({
        variant: "destructive",
        description: "Errore nel caricamento dei capitoli.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchChapters(currentPage, currentStatus);
  }, [currentPage, currentStatus]);

  const handleStartAnalysis = async (chapterId: number) => {
    try {
      setModalConfig({
        isOpen: true,
        chapterId,
        currentAction: "Analisi Iniziale (OCR & Watermarks)",
      });
      await axiosInstance.post(`/Pipeline/analysis/chapter/${chapterId}`);
    } catch (error: unknown) {
      setModalConfig((prev) => ({ ...prev, isOpen: false }));
      let msg = "Errore imprevisto durante l'analisi.";
      if (typeof error === "object" && error !== null && "response" in error) {
        const err = error as { response?: { status?: number; data?: { message?: string } } };
        const status = err.response?.status;
        if (status === 400) msg = err.response?.data?.message || "Impossibile avviare l'analisi.";
        else if (status === 401) msg = "Sessione scaduta.";
        else if (status === 403) msg = "Permessi insufficienti.";
      }
      toast({ variant: "destructive", description: msg });
    }
  };

  const handlePipelineComplete = () => {
    fetchChapters(currentPage, currentStatus);
    if (modalConfig.currentAction.includes("Analisi Iniziale")) {
      toast({ description: "Verrai reindirizzato alla pagina di revisione tra 2 secondi..." });
      setTimeout(() => {
        setModalConfig((prev) => ({ ...prev, isOpen: false }));
        router.push(`/dashboard/revision/${modalConfig.chapterId}`);
      }, 2500);
    } else {
      setTimeout(() => {
        setModalConfig((prev) => ({ ...prev, isOpen: false }));
      }, 2500);
    }
  };

  const handleCloseModal = () => {
    setModalConfig((prev) => ({ ...prev, isOpen: false }));
    fetchChapters(currentPage, currentStatus);
  };

  const handleRevision = (chapterId: number) => {
    router.push(`/dashboard/revision/${chapterId}`);
  };

  // NUOVA AZIONE: Solo Clean
  const handleClean = async (chapterId: number) => {
    try {
      setModalConfig({
        isOpen: true,
        chapterId,
        currentAction: "Pulizia Immagini (Inpainting)",
      });
      await axiosInstance.post(`/Pipeline/chapter/${chapterId}/clean`);
    } catch {
      setModalConfig((prev) => ({ ...prev, isOpen: false }));
      toast({ variant: "destructive", description: "Errore durante l'avvio della pulizia." });
    }
  };

  // AZIONE AGGIORNATA: Solo Typeset
  const handleTypeset = async (chapterId: number) => {
    try {
      setModalConfig({
        isOpen: true,
        chapterId,
        currentAction: "Typesetting e Pubblicazione",
      });
      await axiosInstance.post(`/Pipeline/chapter/${chapterId}/typeset`);
    } catch {
      setModalConfig((prev) => ({ ...prev, isOpen: false }));
      toast({ variant: "destructive", description: "Errore durante il typesetting." });
    }
  };

  const handleForceUnlock = async (chapterId: number) => {
    if (!window.confirm("Sei sicuro di voler forzare lo sblocco di questo capitolo? Fallo solo se l'elaborazione si è bloccata per errore.")) return;
    try {
      setIsLoading(true);
      await axiosInstance.post(`/Chapters/${chapterId}/force-unlock`);
      toast({ description: "Capitolo sbloccato correttamente." });
      await fetchChapters(currentPage, currentStatus);
    } catch {
      toast({
        variant: "destructive",
        description: "Impossibile sbloccare il capitolo.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const tabs = [
    { value: "ALL", label: "Tutti" },
    { value: String(ChapterStatus.Uploaded), label: "Da Analizzare" },
    { value: String(ChapterStatus.PendingRevision), label: "In Revisione" },
    { value: String(ChapterStatus.ReadyForTypeset), label: "Da Typesettare" },
    { value: String(ChapterStatus.Published), label: "Pubblicati" },
  ];

  return (
    <div className="text-white">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-orange-500 to-transparent" />

      <PipelineProgressModal
        isOpen={modalConfig.isOpen}
        chapterId={modalConfig.chapterId}
        currentAction={modalConfig.currentAction}
        onClose={handleCloseModal}
        onComplete={handlePipelineComplete}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 flex flex-col gap-8 sm:gap-10">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <div className="w-1 h-5 bg-orange-500 rounded-full" />
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-500">Aithon Scan</p>
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight leading-none text-white">Pipeline Editoriale</h1>
            <p className="text-sm sm:text-base text-zinc-500 max-w-lg">Gestisci le RAW, revisiona i testi e pubblica i capitoli.</p>
          </div>

          <div className="flex flex-wrap gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => router.push("/dashboard/upload")}
              className="inline-flex items-center gap-2 h-11 px-5 sm:px-6 text-sm sm:text-base font-bold bg-orange-500 hover:bg-orange-400 text-black rounded-xl shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all duration-200 flex-shrink-0"
            >
              <PlusCircle className="h-5 w-5 flex-shrink-0" />
              Carica RAW
            </button>

            <button
              type="button"
              onClick={() => router.push("/dashboard/metadata")}
              className="inline-flex items-center gap-2 h-11 px-4 sm:px-5 text-xs sm:text-sm font-semibold rounded-xl border border-orange-500/40 text-orange-400 hover:text-black bg-black/40 hover:bg-orange-500 shadow-lg shadow-orange-500/10 hover:shadow-orange-500/30 transition-all duration-200 flex-shrink-0"
            >
              <GitBranch className="h-4 w-4 flex-shrink-0" />
              Gestisci Metadati
            </button>

            <button
              type="button"
              onClick={() => router.push("/dashboard/chapters")}
              className="inline-flex items-center gap-2 h-11 px-4 sm:px-5 text-xs sm:text-sm font-semibold rounded-xl border border-zinc-700 text-zinc-200 hover:text-white bg-zinc-950/60 hover:bg-zinc-800 shadow-lg shadow-black/40 transition-all duration-200 flex-shrink-0"
            >
              <Loader2 className="h-4 w-4 flex-shrink-0" />
              Vista Capitoli Avanzata
            </button>
          </div>
        </div>

        <Tabs
          defaultValue="ALL"
          onValueChange={(val: string) => {
            setCurrentStatus(val);
            setCurrentPage(1);
          }}
        >
          <TabsList className="flex flex-wrap gap-1 h-auto p-1.5 bg-zinc-950 border border-zinc-800/60 rounded-2xl w-fit max-w-full">
            {tabs.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="h-9 px-3 sm:px-5 text-xs sm:text-sm font-semibold rounded-xl text-zinc-500 data-[state=active]:bg-orange-500 data-[state=active]:text-black data-[state=active]:shadow-none hover:text-white transition-all duration-200"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value={currentStatus} className="mt-6">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-28 gap-4 text-zinc-600">
                <div className="relative">
                  <GitBranch className="h-10 w-10 text-zinc-800" />
                  <Loader2 className="h-5 w-5 animate-spin text-orange-500 absolute -bottom-1 -right-1" />
                </div>
                <p className="text-sm font-medium">Caricamento in corso…</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <ChapterTable
                  chapters={data?.items || []}
                  onStartAnalysis={handleStartAnalysis}
                  onRevision={handleRevision}
                  onClean={handleClean}
                  onTypeset={handleTypeset}
                  handleForceUnlock={handleForceUnlock}
                />

                {data && data.totalPages > 1 && (
                  <div className="flex items-center justify-between gap-3 bg-zinc-950 border border-zinc-800/60 rounded-2xl px-4 sm:px-6 py-3.5">
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((p) => p - 1)}
                      className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-4 text-sm font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
                    >
                      <ChevronLeft className="h-4 w-4 flex-shrink-0" />
                      <span className="hidden sm:inline">Precedente</span>
                    </button>

                    <span className="text-sm font-semibold text-zinc-500 tabular-nums">
                      <span className="text-white">{data.page}</span>
                      <span className="mx-1.5 text-zinc-700">/</span>
                      <span className="text-white">{data.totalPages}</span>
                    </span>

                    <button
                      type="button"
                      disabled={currentPage === data.totalPages}
                      onClick={() => setCurrentPage((p) => p + 1)}
                      className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-4 text-sm font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
                    >
                      <span className="hidden sm:inline">Successiva</span>
                      <ChevronRight className="h-4 w-4 flex-shrink-0" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
