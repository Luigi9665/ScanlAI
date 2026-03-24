"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { axiosInstance } from "@/lib/axios";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, ImagePlus, Loader2, Save } from "lucide-react";

import { AuthorPicker } from "@/components/metadata/AuthorPicker";
import { ArtistPicker, StudioPicker } from "@/components/metadata/ArtistStudioPicker";
import { GenreMultiSelect } from "@/components/metadata/GenreMultiSelect";
import { extractErrorMessage } from "@/lib/chapter-status";
import type { SeriesResponse } from "@/types/models";

const SERIES_STATUSES = [
  { value: "0", label: "In corso" },
  { value: "1", label: "Completato" },
  { value: "2", label: "In pausa" },
  { value: "3", label: "Abbandonato" },
];

export default function EditSeriesPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const seriesId = params.id;
  const { toast } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("0");
  const [authorId, setAuthorId] = useState<number | null>(null);
  const [artistId, setArtistId] = useState<number | null>(null);
  const [studioId, setStudioId] = useState<number | null>(null);
  const [genreIds, setGenreIds] = useState<number[]>([]);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [existingCoverPath, setExistingCoverPath] = useState<string | null>(null);

  // ── Load existing series data ──────────────────────────────────────────────

  useEffect(() => {
    const fetchSeries = async () => {
      try {
        const { data } = await axiosInstance.get<SeriesResponse>(`/Series/${seriesId}`);
        setTitle(data.title);
        setDescription(data.description ?? "");
        setStatus(String(data.status));
        setAuthorId(data.authorId ?? null);
        setArtistId(data.artistId ?? null);
        setStudioId(data.studioId ?? null);
        // genres come as strings from the response — we need IDs, skip pre-fill
        // (user will re-select if they want to change)
        if (data.coverImagePath) {
          setExistingCoverPath(data.coverImagePath);
          setCoverPreview(`/api/static/${data.coverImagePath}`.replace(/\/+/g, "/"));
        }
      } catch {
        toast({ variant: "destructive", description: "Impossibile caricare i dati della serie." });
        router.push("/dashboard/chapters");
      } finally {
        setIsLoading(false);
      }
    };
    fetchSeries();
  }, [seriesId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setCoverFile(file);
    if (file) {
      const url = URL.createObjectURL(file);
      setCoverPreview(url);
    } else {
      setCoverPreview(existingCoverPath ? `/uploads/${existingCoverPath}` : null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast({ variant: "destructive", description: "Il titolo è obbligatorio." });
      return;
    }

    try {
      setIsSubmitting(true);

      const formData = new FormData();
      formData.append("Title", title.trim());
      formData.append("Description", description.trim());
      formData.append("Status", status);
      if (coverFile) formData.append("CoverImage", coverFile);
      if (authorId !== null) formData.append("AuthorId", String(authorId));
      if (artistId !== null) formData.append("ArtistId", String(artistId));
      if (studioId !== null) formData.append("StudioId", String(studioId));
      genreIds.forEach((id) => formData.append("GenreIds", String(id)));

      await axiosInstance.patch(`/Series/${seriesId}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      toast({ description: "Serie aggiornata con successo!" });
      router.push(`/dashboard/chapters/${seriesId}`);
    } catch (err: unknown) {
      toast({
        variant: "destructive",
        description: extractErrorMessage(err, "Errore imprevisto durante l'aggiornamento."),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="py-16 flex items-center justify-center text-zinc-500">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="py-16 text-white">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-orange-500 to-transparent" />

      <div className="max-w-2xl mx-auto px-6 py-12 flex flex-col gap-10">
        {/* Header */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => router.push(`/dashboard/chapters/${seriesId}`)}
            className="flex items-center gap-2 text-sm text-zinc-500 hover:text-white transition-colors mb-4 w-fit"
          >
            <ArrowLeft className="h-4 w-4" /> Torna alla serie
          </button>
          <div className="flex items-center gap-2">
            <div className="w-1 h-5 bg-orange-500 rounded-full" />
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-500">Modifica</p>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Modifica Serie</h1>
          <p className="text-sm text-zinc-500">Aggiorna i metadati dell&apos;opera. La cover è opzionale se non vuoi cambiarla.</p>
        </div>

        {/* Form card */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-7 bg-zinc-950 border border-zinc-800/60 rounded-2xl p-6 sm:p-8 shadow-[0_0_60px_rgba(0,0,0,0.5)]"
        >
          {/* Titolo */}
          <div className="flex flex-col gap-2">
            <Label className="text-sm font-semibold">
              Titolo <span className="text-orange-500">*</span>
            </Label>
            <Input
              placeholder="es. One Piece"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 bg-zinc-900 border-zinc-800 focus-visible:ring-orange-500/40"
              required
            />
          </div>

          {/* Descrizione */}
          <div className="flex flex-col gap-2">
            <Label className="text-sm font-semibold">Descrizione</Label>
            <Textarea
              placeholder="Sinossi della serie…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="bg-zinc-900 border-zinc-800 focus-visible:ring-orange-500/40 resize-none"
            />
          </div>

          {/* Stato */}
          <div className="flex flex-col gap-2">
            <Label className="text-sm font-semibold">Stato</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-10 bg-zinc-900 border-zinc-800 focus:ring-orange-500/40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-zinc-950 border-zinc-800">
                {SERIES_STATUSES.map(({ value, label }) => (
                  <SelectItem key={value} value={value} className="cursor-pointer">
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Metadata pickers */}
          <div className="flex flex-col gap-5 pt-1">
            <div className="flex items-center gap-2">
              <div className="h-px flex-1 bg-zinc-800" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-600 px-2">Metadati (opzionali)</span>
              <div className="h-px flex-1 bg-zinc-800" />
            </div>
            <AuthorPicker value={authorId} onChange={setAuthorId} label="Autore" placeholder="Seleziona o crea autore…" />
            <ArtistPicker value={artistId} onChange={setArtistId} label="Artista" placeholder="Seleziona o crea artista…" />
            <StudioPicker value={studioId} onChange={setStudioId} label="Studio" placeholder="Seleziona o crea studio…" />
            <GenreMultiSelect value={genreIds} onChange={setGenreIds} label="Generi" placeholder="Seleziona generi…" />
          </div>

          {/* Cover image */}
          <div className="flex flex-col gap-2">
            <Label className="text-sm font-semibold">Cover Image</Label>
            <p className="text-xs text-zinc-600 -mt-1">Lascia vuoto per mantenere la cover attuale.</p>
            <label
              htmlFor="cover-upload"
              className={`flex flex-col items-center justify-center gap-3 border-2 border-dashed rounded-xl cursor-pointer transition-colors overflow-hidden ${
                coverPreview ? "border-orange-500/40 p-0 h-48" : "border-zinc-800 hover:border-zinc-700 hover:bg-white/[0.02] h-36"
              }`}
            >
              {coverPreview ? (
                <img src={coverPreview} alt="Cover preview" className="w-full h-full object-cover" />
              ) : (
                <>
                  <ImagePlus className="h-8 w-8 text-zinc-600" />
                  <span className="text-sm text-zinc-500 px-4 text-center">Clicca per cambiare la cover</span>
                </>
              )}
              <input id="cover-upload" type="file" accept="image/*" className="sr-only" onChange={handleCoverChange} />
            </label>
            {coverFile && (
              <button
                type="button"
                onClick={() => {
                  setCoverFile(null);
                  setCoverPreview(existingCoverPath ? `/uploads/${existingCoverPath}` : null);
                }}
                className="text-xs text-zinc-600 hover:text-red-400 transition-colors self-start mt-1"
              >
                Annulla cambio cover
              </button>
            )}
          </div>

          {/* Submit */}
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-12 text-base font-bold gap-2 bg-orange-500 hover:bg-orange-400 text-black shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all"
          >
            {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
            {isSubmitting ? "Salvataggio in corso…" : "Salva Modifiche"}
          </Button>
        </form>
      </div>
    </div>
  );
}
