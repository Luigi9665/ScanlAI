"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { axiosInstance } from "@/lib/axios";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeft, BookOpen, Brush, Building2, Calendar, Hash, Loader2, Pencil, PenLine, Tag, Trash2, Upload, User } from "lucide-react";
import {
  type ChapterStatus,
  STATUS_LABELS,
  STATUS_STYLES,
  getAllowedRegressions,
  extractErrorMessage,
  formatDate,
  ChapterStatusEnum,
} from "@/lib/chapter-status";
import { toImageUrl } from "@/lib/image";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ChapterItem {
  id: number;
  chapterNumber: number;
  status: ChapterStatus;
  createdAt: string;
  totalPanels: number;
}

interface SeriesDetail {
  id: number;
  title: string;
  description: string;
  status: number;
  coverImagePath: string;
  createdAt: string;
  totalChapters: number;
  authorId: number | null;
  authorName: string | null;
  artistId: number | null;
  artistName: string | null;
  studioId: number | null;
  studioName: string | null;
  genres: string[];
  chapters?: ChapterItem[];
}

const SERIES_STATUS_META: Record<number, { label: string; cls: string }> = {
  0: { label: "In corso", cls: "bg-green-500/15 text-green-400 border-green-500/20" },
  1: { label: "Completato", cls: "bg-sky-500/15   text-sky-400   border-sky-500/20" },
  2: { label: "In pausa", cls: "bg-yellow-500/15 text-yellow-400 border-yellow-500/20" },
  3: { label: "Abbandonato", cls: "bg-red-500/15   text-red-400   border-red-500/20" },
};

// ─── StatusBadge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: ChapterStatus }) {
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${STATUS_STYLES[status]}`}>{STATUS_LABELS[status]}</span>;
}

// ─── StatusRegressor ─────────────────────────────────────────────────────────

function StatusRegressor({ chapter, onStatusChanged }: { chapter: ChapterItem; onStatusChanged: (id: number, s: ChapterStatus) => void }) {
  const { toast } = useToast();
  const [localStatus, setLocalStatus] = useState<ChapterStatus>(chapter.status);
  const [isLoading, setIsLoading] = useState(false);
  const allowed = getAllowedRegressions(localStatus);

  if (allowed.length === 0) return <span className="text-xs text-zinc-600 italic">—</span>;

  const handleChange = async (newStatus: ChapterStatus) => {
    const prev = localStatus;
    setLocalStatus(newStatus);
    setIsLoading(true);
    try {
      await axiosInstance.patch(`/Chapters/${chapter.id}/status`, {
        newStatus: ChapterStatusEnum[newStatus], // mando il numero 0–6
      });
      onStatusChanged(chapter.id, newStatus);
      toast({ description: `Cap. ${chapter.chapterNumber} → ${STATUS_LABELS[newStatus]}` });
    } catch (err) {
      setLocalStatus(prev);
      toast({ variant: "destructive", description: extractErrorMessage(err, "Impossibile cambiare lo stato.") });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <Select value="" onValueChange={(v) => handleChange(v as ChapterStatus)} disabled={isLoading}>
        <SelectTrigger className="h-8 w-full max-w-[180px] bg-zinc-900 border-zinc-800 text-xs focus:ring-orange-500/40">
          <SelectValue placeholder="Regredisci…" />
        </SelectTrigger>
        <SelectContent className="bg-zinc-950 border-zinc-800">
          {allowed.map((s) => (
            <SelectItem key={s} value={s} className="text-xs cursor-pointer">
              ← {STATUS_LABELS[s]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-500" />}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SeriesDetailPage() {
  const router = useRouter();
  const { toast } = useToast();
  const params = useParams();
  const seriesId = params.seriesId as string;

  const [series, setSeries] = useState<SeriesDetail | null>(null);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<ChapterItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ── Fetch ─────────────────────────────────────────────────────────────────

  const fetchSeries = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data } = await axiosInstance.get<SeriesDetail>(`/Series/${seriesId}`);
      setSeries(data);
      // Sort chapters by number descending (newest first)
      setChapters([...(data.chapters ?? [])].sort((a, b) => b.chapterNumber - a.chapterNumber));
    } catch (err) {
      toast({ variant: "destructive", description: extractErrorMessage(err, "Impossibile caricare la serie.") });
    } finally {
      setIsLoading(false);
    }
  }, [seriesId, toast]);

  useEffect(() => {
    fetchSeries();
  }, [fetchSeries]);

  // ── Status change ─────────────────────────────────────────────────────────

  const handleStatusChanged = (id: number, newStatus: ChapterStatus) => {
    setChapters((prev) => prev.map((c) => (c.id === id ? { ...c, status: newStatus } : c)));
  };

  // ── Delete ────────────────────────────────────────────────────────────────

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await axiosInstance.delete(`/Chapters/${deleteTarget.id}`);
      setChapters((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setSeries((prev) => (prev ? { ...prev, totalChapters: Math.max(0, prev.totalChapters - 1) } : prev));
      toast({ description: `Cap. ${deleteTarget.chapterNumber} eliminato.` });
      setDeleteTarget(null);
    } catch (err) {
      toast({ variant: "destructive", description: extractErrorMessage(err, "Impossibile eliminare il capitolo.") });
    } finally {
      setIsDeleting(false);
    }
  };

  // ── Loading ───────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="min-h-screen text-white flex items-center justify-center">
        <div className="flex items-center gap-3 text-zinc-500">
          <Loader2 className="h-6 w-6 animate-spin text-orange-500" />
          <span>Caricamento serie…</span>
        </div>
      </div>
    );
  }

  if (!series) {
    return (
      <div className="min-h-screen text-white flex flex-col items-center justify-center gap-4">
        <BookOpen className="h-12 w-12 text-zinc-700" />
        <p className="text-zinc-500">Serie non trovata.</p>
        <button type="button" onClick={() => router.push("/dashboard/chapters")} className="text-sm text-orange-500 hover:text-orange-400 underline">
          Torna alla lista
        </button>
      </div>
    );
  }

  const coverUrl = toImageUrl(series.coverImagePath);

  const seriesMeta = SERIES_STATUS_META[series.status] ?? {
    label: "Sconosciuto",
    cls: "bg-zinc-800 text-zinc-400 border-zinc-700",
  };

  return (
    <div className="py-16 text-white">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-orange-500 to-transparent" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 flex flex-col gap-8">
        {/* Back */}
        <button
          type="button"
          onClick={() => router.push("/dashboard/chapters")}
          className="flex items-center gap-2 text-sm text-zinc-500 hover:text-white transition-colors w-fit"
        >
          <ArrowLeft className="h-4 w-4" /> Gestione Opere
        </button>

        {/* ── Series meta card ─────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row gap-6 bg-zinc-950 border border-zinc-800/60 rounded-2xl p-5 sm:p-6 shadow-xl">
          {/* Cover */}
          <div className="flex-shrink-0 w-28 sm:w-36 mx-auto sm:mx-0">
            <div className="rounded-xl overflow-hidden border border-zinc-800 aspect-[3/4] bg-zinc-900">
              {coverUrl ? (
                <img src={coverUrl} alt={series.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <BookOpen className="w-10 h-10 text-zinc-700" />
                </div>
              )}
            </div>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-1 h-5 bg-orange-500 rounded-full" />
                  <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-500">Opera</p>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{series.title}</h1>
              </div>
              <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${seriesMeta.cls}`}>{seriesMeta.label}</span>
            </div>

            {/* Genres */}
            {series.genres.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {series.genres.map((g) => (
                  <span key={g} className="inline-flex items-center gap-1 text-xs bg-zinc-900 border border-zinc-800 text-zinc-400 px-2 py-0.5 rounded-lg">
                    <Tag className="w-3 h-3" />
                    {g}
                  </span>
                ))}
              </div>
            )}

            {/* Credits */}
            <div className="flex flex-wrap gap-4 text-xs text-zinc-500">
              {series.authorName && (
                <div className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-zinc-600" />
                  {series.authorName}
                </div>
              )}
              {series.artistName && (
                <div className="flex items-center gap-1.5">
                  <Brush className="w-3.5 h-3.5 text-zinc-600" />
                  {series.artistName}
                </div>
              )}
              {series.studioName && (
                <div className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-zinc-600" />
                  {series.studioName}
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-zinc-600" />
                {series.totalChapters} capitoli
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-zinc-600" />
                {formatDate(series.createdAt)}
              </div>
            </div>

            {/* Description */}
            {series.description && <p className="text-sm text-zinc-500 leading-relaxed line-clamp-3">{series.description}</p>}

            {/* Upload CTA + Edit */}
            <div className="pt-1 flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => router.push(`/dashboard/upload?seriesId=${series.id}`)}
                className="inline-flex items-center gap-2 h-9 px-4 text-sm font-bold bg-orange-500 hover:bg-orange-400 text-black rounded-xl shadow-md shadow-orange-500/20 transition-all duration-200"
              >
                <Upload className="h-4 w-4" />
                Carica RAW
              </button>
              <button
                type="button"
                onClick={() => router.push(`/dashboard/series/${series.id}/edit`)}
                className="inline-flex items-center gap-2 h-9 px-4 text-sm font-semibold border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl transition-all duration-200"
              >
                <Pencil className="h-4 w-4" />
                Modifica serie
              </button>
            </div>
          </div>
        </div>

        {/* ── Chapters ─────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-1 h-6 bg-orange-500 rounded-full" />
            <h2 className="text-xl font-black">Capitoli</h2>
            <span className="text-xs font-semibold text-zinc-600 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-lg tabular-nums">
              {chapters.length}
            </span>
          </div>

          {chapters.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 border border-dashed border-zinc-800 rounded-2xl text-center">
              <BookOpen className="w-10 h-10 text-zinc-700" />
              <p className="text-sm text-zinc-600">Nessun capitolo ancora. Carica le prime RAW!</p>
              <button
                type="button"
                onClick={() => router.push(`/dashboard/upload?seriesId=${series.id}`)}
                className="inline-flex items-center gap-2 h-9 px-4 text-sm font-bold bg-orange-500 hover:bg-orange-400 text-black rounded-xl transition-all"
              >
                <Upload className="h-4 w-4" /> Carica RAW
              </button>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden lg:block rounded-2xl border border-zinc-800/60 overflow-hidden bg-zinc-950 shadow-xl">
                {/* Header */}
                <div className="grid grid-cols-[minmax(60px,80px)_minmax(140px,1.2fr)_minmax(120px,0.9fr)_minmax(80px,0.6fr)_minmax(180px,1.3fr)_minmax(72px,0.4fr)_minmax(72px,0.4fr)] px-4 lg:px-5 py-3 border-b border-zinc-800/60 bg-black/30">
                  {["Cap.", "Stato", "Data", "Pannelli", "Regredisci", "Revisione", "Elimina"].map((h) => (
                    <span key={h} className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-600 truncate">
                      {h}
                    </span>
                  ))}
                </div>

                {/* Rows */}
                <div className="divide-y divide-zinc-800/40">
                  {chapters.map((ch) => (
                    <div
                      key={ch.id}
                      className="grid grid-cols-[minmax(60px,80px)_minmax(140px,1.2fr)_minmax(120px,0.9fr)_minmax(80px,0.6fr)_minmax(180px,1.3fr)_minmax(72px,0.4fr)_minmax(72px,0.4fr)] px-4 lg:px-5 py-3.5 items-center gap-2 hover:bg-white/[0.02] transition-colors"
                    >
                      {/* Cap. */}
                      <span className="text-sm font-bold text-white tabular-nums">{ch.chapterNumber}</span>

                      {/* Stato */}
                      <div className="min-w-0">
                        <StatusBadge status={ch.status} />
                      </div>

                      {/* Data */}
                      <span className="text-xs text-zinc-500 font-medium whitespace-nowrap">{formatDate(ch.createdAt)}</span>

                      {/* Pannelli */}
                      <span className="text-sm text-zinc-500 tabular-nums whitespace-nowrap">{ch.totalPanels}</span>

                      {/* Regredisci */}
                      <div className="min-w-0 max-w-xs">
                        <StatusRegressor chapter={ch} onStatusChanged={handleStatusChanged} />
                      </div>

                      {/* Revisione */}
                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={() => router.push(`/dashboard/revision/${ch.id}`)}
                          title="Apri revisione"
                          className="h-8 w-8 flex items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800 hover:border-orange-500/40 hover:bg-orange-500/10 text-zinc-500 hover:text-orange-400 transition-all"
                        >
                          <PenLine className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Elimina */}
                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ch)}
                          title="Elimina capitolo"
                          className="h-8 w-8 flex items-center justify-center rounded-lg bg-red-950/40 hover:bg-red-950/70 border border-red-900/50 hover:border-red-700/60 text-red-400 hover:text-red-300 transition-all"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Mobile cards */}
              <div className="flex flex-col gap-3 lg:hidden">
                {chapters.map((ch) => (
                  <div key={ch.id} className="bg-zinc-950 border border-zinc-800/60 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-white">Capitolo {ch.chapterNumber}</p>
                        <p className="text-xs text-zinc-600 mt-0.5">
                          {ch.totalPanels} pannelli · {formatDate(ch.createdAt)}
                        </p>
                      </div>
                      <StatusBadge status={ch.status} />
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-zinc-800/50 gap-2 flex-wrap">
                      <StatusRegressor chapter={ch} onStatusChanged={handleStatusChanged} />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => router.push(`/dashboard/revision/${ch.id}`)}
                          className="h-8 w-8 flex items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800 hover:border-orange-500/40 text-zinc-500 hover:text-orange-400 transition-all"
                        >
                          <PenLine className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ch)}
                          className="h-8 w-8 flex items-center justify-center rounded-lg bg-red-950/40 border border-red-900/50 text-red-400 transition-all"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Delete confirm */}
      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="bg-zinc-950 border-zinc-800 shadow-2xl max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-white">Eliminare il capitolo?</DialogTitle>
            <DialogDescription className="text-zinc-500 leading-relaxed">
              Stai per eliminare <span className="font-semibold text-white">Cap. {deleteTarget?.chapterNumber}</span> di{" "}
              <span className="font-semibold text-white">&quot;{series.title}&quot;</span>.
              <span className="text-red-400 font-medium mt-1 block">Hard delete: pannelli, blocchi e gruppi verranno eliminati permanentemente.</span>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={isDeleting} className="border-zinc-800">
              Annulla
            </Button>
            <Button onClick={confirmDelete} disabled={isDeleting} className="bg-red-600 hover:bg-red-500 text-white gap-2">
              {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Elimina definitivamente
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
