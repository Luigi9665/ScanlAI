"use client";

import { useState, useRef } from "react";
import { axiosInstance } from "@/lib/axios";
import { useToast } from "@/components/ui/use-toast";
import { Input } from "@/components/ui/input";
import { BookOpen, Loader2, Search, X } from "lucide-react";
import type { MangaFireSeriesDto } from "@/types/models";

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-zinc-800/50 overflow-hidden bg-zinc-950">
      <div className="aspect-[3/4] bg-zinc-800" />
      <div className="p-3 space-y-2">
        <div className="h-3.5 bg-zinc-800 rounded w-4/5" />
        <div className="h-3 bg-zinc-800 rounded w-2/5" />
      </div>
    </div>
  );
}

// ─── Series card ──────────────────────────────────────────────────────────────

function SeriesCard({
  series,
  selected,
  onSelect,
}: {
  series: MangaFireSeriesDto;
  selected: boolean;
  onSelect: (s: MangaFireSeriesDto) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(series)}
      className={`group text-left flex flex-col rounded-2xl overflow-hidden border transition-all duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 ${
        selected
          ? "border-orange-500 shadow-lg shadow-orange-500/20"
          : "border-zinc-800/60 hover:border-orange-500/30 bg-zinc-950 shadow-lg hover:shadow-orange-500/10"
      }`}
    >
      {/* Cover */}
      <div className="relative w-full aspect-[3/4] bg-zinc-900 overflow-hidden flex-shrink-0">
        {series.coverUrl ? (
          <img
            src={series.coverUrl}
            alt={series.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <BookOpen className="w-12 h-12 text-zinc-700" />
          </div>
        )}
        {selected && (
          <div className="absolute inset-0 bg-orange-500/20 flex items-center justify-center">
            <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center shadow-lg">
              <svg className="w-4 h-4 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
          </div>
        )}
        {series.year && (
          <div className="absolute top-2 left-2">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-zinc-900/80 border-zinc-700 text-zinc-400">
              {series.year}
            </span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-col gap-1 p-3 flex-1 bg-zinc-950">
        <h3 className="text-sm font-bold text-white leading-tight line-clamp-2 group-hover:text-orange-400 transition-colors">
          {series.title}
        </h3>
        {series.genres.length > 0 && (
          <p className="text-[10px] text-zinc-500 truncate">{series.genres.slice(0, 3).join(", ")}</p>
        )}
      </div>
    </button>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  onSelect: (series: MangaFireSeriesDto) => void;
  selectedId?: string;
}

export default function MangaFireSearchPanel({ onSelect, selectedId }: Props) {
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MangaFireSeriesDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const handleSearch = async () => {
    const q = query.trim();
    if (!q) return;

    abortRef.current?.abort();
    abortRef.current = new AbortController();

    setIsLoading(true);
    setSearched(true);

    try {
      const { data } = await axiosInstance.get<MangaFireSeriesDto[]>("/MangaFire/search", {
        params: { query: q, limit: 20 },
        signal: abortRef.current.signal,
      });
      setResults(data);
    } catch (err: unknown) {
      if ((err as { name?: string }).name !== "CanceledError") {
        toast({ variant: "destructive", description: "Errore durante la ricerca su MangaFire." });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handleSearch();
  };

  const handleClear = () => {
    setQuery("");
    setResults([]);
    setSearched(false);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Search bar */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 pointer-events-none" />
          <Input
            placeholder="Cerca un manga su MangaFire…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className="pl-9 pr-9 bg-zinc-900 border-zinc-800 h-11 focus-visible:ring-orange-500/40 text-white placeholder:text-zinc-600"
          />
          {query && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={handleSearch}
          disabled={isLoading || !query.trim()}
          className="inline-flex items-center gap-2 h-11 px-5 text-sm font-bold bg-orange-500 hover:bg-orange-400 disabled:opacity-50 disabled:cursor-not-allowed text-black rounded-xl shadow-lg shadow-orange-500/20 transition-all duration-200"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          Cerca
        </button>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : searched && results.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-16 border border-dashed border-zinc-800 rounded-2xl">
          <BookOpen className="w-10 h-10 text-zinc-700" />
          <div className="text-center">
            <p className="text-sm font-bold text-white">Nessun risultato</p>
            <p className="text-xs text-zinc-600 mt-0.5">Prova con un titolo diverso.</p>
          </div>
        </div>
      ) : results.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {results.map((s) => (
            <SeriesCard
              key={s.mangaFireId}
              series={s}
              selected={selectedId === s.mangaFireId}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 py-16 border border-dashed border-zinc-800 rounded-2xl text-center">
          <Search className="w-10 h-10 text-zinc-700" />
          <p className="text-sm text-zinc-600">Digita il titolo e premi Cerca per trovare un manga.</p>
        </div>
      )}
    </div>
  );
}
