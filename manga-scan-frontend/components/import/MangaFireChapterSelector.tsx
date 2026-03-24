"use client";

import { useCallback, useEffect, useState } from "react";
import { axiosInstance } from "@/lib/axios";
import { useToast } from "@/components/ui/use-toast";
import { CheckSquare, Download, Loader2, Square } from "lucide-react";
import type { MangaFireChapterDto, MangaFireDownloadResultDto, MangaFireSeriesDto } from "@/types/models";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function chapterLabel(ch: MangaFireChapterDto) {
  const num = ch.chapterNumber ? `Cap. ${ch.chapterNumber}` : ch.mangaFireChapterId;
  return ch.title ? `${num} — ${ch.title}` : num;
}

// ─── Skeleton row ─────────────────────────────────────────────────────────────

function SkeletonRow() {
  return (
    <div className="animate-pulse flex items-center gap-3 px-4 py-3 border-b border-zinc-800/40">
      <div className="w-4 h-4 rounded bg-zinc-800" />
      <div className="h-3.5 bg-zinc-800 rounded flex-1 max-w-xs" />
      <div className="h-3 bg-zinc-800 rounded w-20 ml-auto" />
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  series: MangaFireSeriesDto;
  language?: string;
  onDownloadComplete?: (result: MangaFireDownloadResultDto) => void;
}

export default function MangaFireChapterSelector({ series, language = "en", onDownloadComplete }: Props) {
  const { toast } = useToast();
  const [chapters, setChapters] = useState<MangaFireChapterDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [downloading, setDownloading] = useState<string | null>(null);

  const fetchChapters = useCallback(async () => {
    setIsLoading(true);
    setSelected(new Set());
    try {
      const { data } = await axiosInstance.get<MangaFireChapterDto[]>("/MangaFire/chapters", {
        params: { series_url: series.seriesUrl, language },
      });
      setChapters(data);
    } catch {
      toast({ variant: "destructive", description: "Impossibile caricare i capitoli." });
    } finally {
      setIsLoading(false);
    }
  }, [series.seriesUrl, language, toast]);

  useEffect(() => {
    fetchChapters();
  }, [fetchChapters]);

  // ─── Selection handlers ────────────────────────────────────────────────────

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === chapters.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(chapters.map((c) => c.mangaFireChapterId)));
    }
  };

  // ─── Download ──────────────────────────────────────────────────────────────

  const downloadSelected = async () => {
    if (selected.size === 0) return;

    const toDownload = chapters.filter((c) => selected.has(c.mangaFireChapterId));

    for (const ch of toDownload) {
      const seriesSlug = series.mangaFireId;
      const chapterId = `${seriesSlug}-ch${ch.chapterNumber ?? ch.mangaFireChapterId}`;

      setDownloading(ch.mangaFireChapterId);
      try {
        const { data } = await axiosInstance.post<MangaFireDownloadResultDto>("/MangaFire/chapter/download", {
          chapterUrl: ch.chapterUrl,
          chapterId,
        });

        if (data.success) {
          toast({
            description: `Cap. ${ch.chapterNumber ?? ch.mangaFireChapterId}: ${data.panelsDownloaded} panel scaricati.`,
          });
          onDownloadComplete?.(data);
        } else {
          toast({
            variant: "destructive",
            description: `Cap. ${ch.chapterNumber}: ${data.errors[0] ?? "errore sconosciuto"}.`,
          });
        }
      } catch {
        toast({
          variant: "destructive",
          description: `Errore download cap. ${ch.chapterNumber ?? ch.mangaFireChapterId}.`,
        });
      } finally {
        setDownloading(null);
      }
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  const allSelected = chapters.length > 0 && selected.size === chapters.length;
  const someSelected = selected.size > 0 && !allSelected;

  return (
    <div className="flex flex-col gap-4">
      {/* Serie header */}
      <div className="flex items-center gap-4 p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
        {series.coverUrl && (
          <img
            src={series.coverUrl}
            alt={series.title}
            className="w-12 h-16 object-cover rounded-lg flex-shrink-0"
          />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-orange-500 mb-0.5">Serie selezionata</p>
          <h2 className="text-base font-black text-white truncate">{series.title}</h2>
          {series.genres.length > 0 && (
            <p className="text-xs text-zinc-500 truncate mt-0.5">{series.genres.slice(0, 4).join(", ")}</p>
          )}
        </div>
      </div>

      {/* Toolbar */}
      {!isLoading && chapters.length > 0 && (
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex items-center gap-2 h-9 px-4 text-sm font-semibold rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 transition-all"
          >
            {allSelected ? <CheckSquare className="h-4 w-4 text-orange-500" /> : someSelected ? <CheckSquare className="h-4 w-4 text-zinc-500" /> : <Square className="h-4 w-4 text-zinc-500" />}
            {allSelected ? "Deseleziona tutti" : "Seleziona tutti"}
          </button>
          <span className="text-sm text-zinc-600">
            {selected.size > 0 ? `${selected.size} / ${chapters.length} selezionati` : `${chapters.length} capitoli`}
          </span>
          {selected.size > 0 && (
            <button
              type="button"
              onClick={downloadSelected}
              disabled={downloading !== null}
              className="inline-flex items-center gap-2 h-9 px-5 ml-auto text-sm font-bold bg-orange-500 hover:bg-orange-400 disabled:opacity-50 disabled:cursor-not-allowed text-black rounded-xl shadow-lg shadow-orange-500/20 transition-all duration-200"
            >
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {downloading ? "Download in corso…" : `Scarica ${selected.size > 1 ? `${selected.size} capitoli` : "capitolo"}`}
            </button>
          )}
        </div>
      )}

      {/* Chapter list */}
      <div className="rounded-2xl border border-zinc-800 overflow-hidden">
        {isLoading ? (
          <div>
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonRow key={i} />
            ))}
          </div>
        ) : chapters.length === 0 ? (
          <div className="py-12 flex flex-col items-center gap-3 text-center">
            <p className="text-sm font-bold text-white">Nessun capitolo disponibile</p>
            <p className="text-xs text-zinc-600">Prova con un&apos;altra lingua o serie.</p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/40 max-h-[520px] overflow-y-auto scrollbar-thin scrollbar-track-zinc-900 scrollbar-thumb-zinc-700">
            {chapters.map((ch) => {
              const isSelected = selected.has(ch.mangaFireChapterId);
              const isDownloading = downloading === ch.mangaFireChapterId;

              return (
                <button
                  key={ch.mangaFireChapterId}
                  type="button"
                  onClick={() => !isDownloading && toggle(ch.mangaFireChapterId)}
                  disabled={isDownloading}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                    isSelected
                      ? "bg-orange-500/10 hover:bg-orange-500/15"
                      : "hover:bg-zinc-800/50"
                  } disabled:cursor-default`}
                >
                  {isDownloading ? (
                    <Loader2 className="h-4 w-4 text-orange-500 animate-spin flex-shrink-0" />
                  ) : isSelected ? (
                    <CheckSquare className="h-4 w-4 text-orange-500 flex-shrink-0" />
                  ) : (
                    <Square className="h-4 w-4 text-zinc-600 flex-shrink-0" />
                  )}

                  <span className={`flex-1 text-sm font-medium truncate ${isSelected ? "text-white" : "text-zinc-400"}`}>
                    {chapterLabel(ch)}
                  </span>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    {ch.pageCount != null && (
                      <span className="text-[10px] text-zinc-600 tabular-nums">{ch.pageCount}p</span>
                    )}
                    {ch.publishedAt && (
                      <span className="text-[10px] text-zinc-700 tabular-nums hidden sm:inline">
                        {ch.publishedAt.slice(0, 10)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
