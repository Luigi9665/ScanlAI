"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { axiosInstance } from "@/lib/axios";
import { useToast } from "@/components/ui/use-toast";
import { Input } from "@/components/ui/input";
import { ArrowLeft, BookOpen, Calendar, Hash, Loader2, Plus, RefreshCw, Search, User } from "lucide-react";
import { extractErrorMessage, formatDate } from "@/lib/chapter-status";
import { toImageUrl } from "@/lib/image";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SeriesCard {
  id: number;
  title: string;
  description: string;
  status: number;
  coverImagePath: string;
  createdAt: string;
  totalChapters: number;
  authorName: string | null;
  artistName: string | null;
  studioName: string | null;
  genres: string[];
}

const SERIES_STATUS_META: Record<number, { label: string; cls: string }> = {
  0: { label: "In corso", cls: "bg-green-500/15 text-green-400 border-green-500/20" },
  1: { label: "Completato", cls: "bg-sky-500/15   text-sky-400   border-sky-500/20" },
  2: { label: "In pausa", cls: "bg-yellow-500/15 text-yellow-400 border-yellow-500/20" },
  3: { label: "Abbandonato", cls: "bg-red-500/15   text-red-400   border-red-500/20" },
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-zinc-800/50 overflow-hidden bg-zinc-950">
      <div className="aspect-[3/4] bg-zinc-800" />
      <div className="p-3 space-y-2.5">
        <div className="h-3.5 bg-zinc-800 rounded w-4/5" />
        <div className="h-3 bg-zinc-800 rounded w-1/2" />
        <div className="h-px bg-zinc-800/60" />
        <div className="flex justify-between">
          <div className="h-3 bg-zinc-800 rounded w-10" />
          <div className="h-3 bg-zinc-800 rounded w-16" />
        </div>
      </div>
    </div>
  );
}

function SeriesCardItem({ series, onClick }: { series: SeriesCard; onClick: () => void }) {
  const meta = SERIES_STATUS_META[series.status] ?? {
    label: "Sconosciuto",
    cls: "bg-zinc-800 text-zinc-400 border-zinc-700",
  };
  const coverUrl = toImageUrl(series.coverImagePath);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left flex flex-col bg-zinc-950 border border-zinc-800/60 hover:border-orange-500/30 rounded-2xl overflow-hidden shadow-lg hover:shadow-orange-500/10 transition-all duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50"
    >
      {/* Cover */}
      <div className="relative w-full aspect-[3/4] bg-zinc-900 overflow-hidden flex-shrink-0">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={series.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <BookOpen className="w-12 h-12 text-zinc-700" />
          </div>
        )}
        <div className="absolute top-2 left-2">
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.cls}`}>{meta.label}</span>
        </div>
      </div>

      {/* Info */}
      <div className="flex flex-col gap-1.5 p-3 flex-1">
        <h3 className="text-sm font-bold text-white leading-tight line-clamp-2 group-hover:text-orange-400 transition-colors">{series.title}</h3>
        {series.authorName && (
          <div className="flex items-center gap-1 text-xs text-zinc-500">
            <User className="w-3 h-3 flex-shrink-0" />
            <span className="truncate">{series.authorName}</span>
          </div>
        )}
        <div className="flex items-center justify-between mt-auto pt-1.5 border-t border-zinc-800/60">
          <div className="flex items-center gap-1 text-xs text-zinc-600">
            <Hash className="w-3 h-3" />
            <span className="tabular-nums">{series.totalChapters}</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-zinc-600">
            <Calendar className="w-3 h-3" />
            <span>{formatDate(series.createdAt)}</span>
          </div>
        </div>
      </div>
    </button>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ChaptersPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [series, setSeries] = useState<SeriesCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchSeries = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data } = await axiosInstance.get<SeriesCard[]>("/Series");
      setSeries([...data].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    } catch (err) {
      toast({ variant: "destructive", description: extractErrorMessage(err, "Impossibile caricare le serie.") });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchSeries();
  }, [fetchSeries]);

  const filtered = series.filter((s) => s.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="py-16 text-white">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-orange-500 to-transparent" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 flex flex-col gap-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-5">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="flex items-center gap-2 text-sm text-zinc-500 hover:text-white transition-colors mb-1"
            >
              <ArrowLeft className="h-4 w-4" /> Dashboard
            </button>
            <div className="flex items-center gap-2">
              <div className="w-1 h-5 bg-orange-500 rounded-full" />
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-500">Catalogo</p>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Gestione Opere</h1>
            <p className="text-sm text-zinc-500">Scegli un&apos;opera per gestire capitoli e metadati.</p>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              type="button"
              onClick={fetchSeries}
              disabled={isLoading}
              className="h-10 w-10 flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-500 hover:text-white transition-all disabled:opacity-50"
              title="Ricarica"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => router.push("/dashboard/series/new")}
              className="inline-flex items-center gap-2 h-10 px-4 sm:px-5 text-sm font-bold bg-orange-500 hover:bg-orange-400 text-black rounded-xl shadow-lg shadow-orange-500/20 transition-all duration-200"
            >
              <Plus className="h-4 w-4" />
              Nuova Serie
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-600 pointer-events-none" />
            <Input
              placeholder="Cerca per titolo…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-zinc-900 border-zinc-800 h-10 focus-visible:ring-orange-500/40"
            />
          </div>
          {!isLoading && (
            <span className="text-sm text-zinc-600 flex-shrink-0">
              {filtered.length < series.length ? `${filtered.length} / ${series.length}` : `${series.length} serie`}
            </span>
          )}
        </div>

        {/* Grid / States */}
        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20 border border-dashed border-zinc-800 rounded-2xl">
            <BookOpen className="w-12 h-12 text-zinc-700" />
            <div className="text-center">
              <p className="text-base font-bold text-white mb-1">{search ? "Nessuna serie trovata" : "Nessuna serie ancora"}</p>
              <p className="text-sm text-zinc-600">{search ? `Nessun risultato per "${search}".` : "Inizia creando la prima opera."}</p>
            </div>
            {!search && (
              <button
                type="button"
                onClick={() => router.push("/dashboard/series/new")}
                className="inline-flex items-center gap-2 h-10 px-5 text-sm font-bold bg-orange-500 hover:bg-orange-400 text-black rounded-xl transition-all"
              >
                <Plus className="h-4 w-4" /> Nuova Serie
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {filtered.map((s) => (
              <SeriesCardItem key={s.id} series={s} onClick={() => router.push(`/dashboard/chapters/${s.id}`)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
