"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Flame, Loader2, Search, Sparkles } from "lucide-react";
import MangaFireSearchPanel from "@/components/import/MangaFireSearchPanel";
import MangaFireChapterSelector from "@/components/import/MangaFireChapterSelector";
import { axiosInstance } from "@/lib/axios";
import { useToast } from "@/components/ui/use-toast";
import type { MangaFireDownloadResultDto, MangaFireSeriesDto } from "@/types/models";

// ─── Step indicator ───────────────────────────────────────────────────────────

function StepBadge({ step, current, label, icon }: { step: number; current: number; label: string; icon: React.ReactNode }) {
  const done = current > step;
  const active = current === step;
  return (
    <div className={`flex items-center gap-2 text-sm font-bold transition-colors ${active ? "text-orange-400" : done ? "text-zinc-400" : "text-zinc-700"}`}>
      <div
        className={`w-7 h-7 rounded-full flex items-center justify-center border-2 transition-colors ${
          active ? "border-orange-500 bg-orange-500/10 text-orange-400" : done ? "border-zinc-600 bg-zinc-800 text-zinc-400" : "border-zinc-800 text-zinc-700"
        }`}
      >
        {done ? (
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          icon
        )}
      </div>
      <span className="hidden sm:inline">{label}</span>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type Step = 1 | 2 | 3;

export default function MangaFireImportPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [step, setStep] = useState<Step>(1);
  const [selectedSeries, setSelectedSeries] = useState<MangaFireSeriesDto | null>(null);
  const [downloadLog, setDownloadLog] = useState<MangaFireDownloadResultDto[]>([]);

  // Auto-create series states
  const [isCreatingSeries, setIsCreatingSeries] = useState(false);
  const [createdSeriesId, setCreatedSeriesId] = useState<number | null>(null);

  const handleSelectSeries = (series: MangaFireSeriesDto) => {
    setSelectedSeries(series);
    setCreatedSeriesId(null);
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDownloadComplete = (result: MangaFireDownloadResultDto) => {
    setDownloadLog((prev) => [result, ...prev]);
    if (step !== 3) setStep(3);
  };

  const handleCreateSeries = async () => {
    if (!selectedSeries) return;
    setIsCreatingSeries(true);
    try {
      const { data } = await axiosInstance.post("/MangaFire/series/create", {
        title: selectedSeries.title,
        status: selectedSeries.status ?? null,
        coverUrl: selectedSeries.coverUrl ?? null,
        description: null,
      });
      setCreatedSeriesId(data.id as number);
      toast({ description: `Serie "${selectedSeries.title}" creata con successo!` });
    } catch {
      toast({ variant: "destructive", description: "Errore durante la creazione della serie." });
    } finally {
      setIsCreatingSeries(false);
    }
  };

  return (
    <div className="py-16 text-white">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-orange-500 to-transparent" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 flex flex-col gap-8">
        {/* Header */}
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="flex items-center gap-2 text-sm text-zinc-500 hover:text-white transition-colors w-fit"
          >
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </button>

          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-1 h-5 bg-orange-500 rounded-full" />
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-500">Import</p>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight flex items-center gap-3">
                <Flame className="h-8 w-8 text-orange-500" />
                MangaFire
              </h1>
              <p className="text-sm text-zinc-500 mt-1">Cerca un manga, seleziona i capitoli e scaricali sui nostri server.</p>
            </div>

            {/* Step indicator */}
            <div className="flex items-center gap-4 flex-shrink-0">
              <StepBadge step={1} current={step} label="Cerca" icon={<Search className="w-3.5 h-3.5" />} />
              <div className="h-px w-6 bg-zinc-800" />
              <StepBadge step={2} current={step} label="Capitoli" icon={<span className="text-[10px] font-black">2</span>} />
              <div className="h-px w-6 bg-zinc-800" />
              <StepBadge step={3} current={step} label="Completato" icon={<Download className="w-3.5 h-3.5" />} />
            </div>
          </div>
        </div>

        {/* Step 1 — Search */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-400 text-xs font-black flex items-center justify-center">
                1
              </span>
              Cerca su MangaFire
            </h2>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-sm text-zinc-500 hover:text-orange-400 transition-colors"
              >
                Cambia serie
              </button>
            )}
          </div>

          {step === 1 ? (
            <MangaFireSearchPanel onSelect={handleSelectSeries} selectedId={selectedSeries?.mangaFireId} />
          ) : (
            selectedSeries && (
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-zinc-900/50 border border-zinc-800">
                {selectedSeries.coverUrl && (
                  <img
                    src={selectedSeries.coverUrl}
                    alt={selectedSeries.title}
                    className="w-10 h-14 object-cover rounded-lg flex-shrink-0"
                  />
                )}
                <div>
                  <p className="text-xs text-zinc-500 mb-0.5">Serie selezionata</p>
                  <p className="text-sm font-bold text-white">{selectedSeries.title}</p>
                </div>
              </div>
            )
          )}
        </section>

        {/* Step 2 — Chapters */}
        {selectedSeries && step >= 2 && (
          <section className="flex flex-col gap-4">
            <h2 className="text-lg font-black flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-400 text-xs font-black flex items-center justify-center">
                2
              </span>
              Seleziona e scarica i capitoli
            </h2>

            {/* Auto-create series card */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-orange-400 flex-shrink-0" />
                    Serie non ancora nel sistema?
                  </p>
                  <p className="text-xs text-zinc-500">
                    Crea automaticamente la serie &ldquo;{selectedSeries.title}&rdquo; nel database locale con cover e stato importati da MangaFire.
                  </p>
                </div>

                {createdSeriesId === null ? (
                  <button
                    type="button"
                    onClick={handleCreateSeries}
                    disabled={isCreatingSeries}
                    className="flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-60 disabled:cursor-not-allowed text-black text-sm font-bold transition-colors shadow-lg shadow-orange-500/20"
                  >
                    {isCreatingSeries ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {isCreatingSeries ? "Creazione…" : "Crea Serie Automaticamente"}
                  </button>
                ) : (
                  <div className="flex-shrink-0 flex items-center gap-3 px-4 py-2 rounded-xl bg-green-500/10 border border-green-500/25 text-green-400 text-sm font-bold">
                    <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Serie creata!
                  </div>
                )}
              </div>

              {createdSeriesId !== null && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                  <div className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
                  <p className="text-sm text-zinc-300 flex-1">
                    Serie creata con ID <span className="font-bold text-white">#{createdSeriesId}</span>.
                  </p>
                  <a
                    href={`/dashboard/upload?seriesId=${createdSeriesId}`}
                    className="flex-shrink-0 text-xs font-bold text-orange-400 hover:text-orange-300 transition-colors underline underline-offset-2"
                  >
                    Carica capitoli →
                  </a>
                </div>
              )}
            </div>

            <MangaFireChapterSelector
              series={selectedSeries}
              language="en"
              onDownloadComplete={handleDownloadComplete}
            />
          </section>
        )}

        {/* Step 3 — Download log */}
        {downloadLog.length > 0 && (
          <section className="flex flex-col gap-4">
            <h2 className="text-lg font-black flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-green-500/10 border border-green-500/30 text-green-400 text-xs font-black flex items-center justify-center">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </span>
              Download completati
            </h2>
            <div className="rounded-2xl border border-zinc-800 overflow-hidden divide-y divide-zinc-800/60">
              {downloadLog.map((r, i) => (
                <div key={i} className="flex items-center gap-4 px-4 py-3">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${r.success ? "bg-green-500" : "bg-red-500"}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{r.chapterId}</p>
                    {r.errors.length > 0 && (
                      <p className="text-xs text-red-400 truncate">{r.errors[0]}</p>
                    )}
                  </div>
                  <div className="flex-shrink-0 text-right">
                    <p className="text-sm font-bold tabular-nums text-zinc-300">{r.panelsDownloaded}</p>
                    <p className="text-[10px] text-zinc-600">panel</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
