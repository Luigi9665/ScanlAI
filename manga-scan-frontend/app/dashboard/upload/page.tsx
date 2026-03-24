"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { axiosInstance } from "@/lib/axios";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ArrowLeft, Database, Flame, ImagePlus, Info, Loader2, Upload, Check, ChevronsUpDown, LayoutGrid } from "lucide-react";

import { AuthorPicker } from "@/components/metadata/AuthorPicker";
import { ArtistPicker, StudioPicker } from "@/components/metadata/ArtistStudioPicker";
import { GenreMultiSelect } from "@/components/metadata/GenreMultiSelect";
import { extractErrorMessage } from "@/lib/chapter-status";
import type { RawsFolderDto } from "@/types/models";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SeriesItem {
  id: number;
  title: string;
}

interface SeriesChapterInfo {
  seriesId: number;
  seriesTitle: string;
  totalChapters: number;
  lastChapterNumber: number | null;
  existingChapterNumbers: number[];
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function UploadChapterPage() {
  return (
    <Suspense fallback={<div className="py-16 text-zinc-500 text-center">Caricamento…</div>}>
      <UploadChapterContent />
    </Suspense>
  );
}

function UploadChapterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  // Series
  const [seriesOpen, setSeriesOpen] = useState(false);
  const [seriesList, setSeriesList] = useState<SeriesItem[]>([]);
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>("");
  const [isLoadingSeries, setIsLoadingSeries] = useState(false);

  // Pre-selected from query param
  const querySeriesId = searchParams.get("seriesId") ?? "";
  const isSeriesLocked = !!querySeriesId;

  // Chapter
  const [chapterNumber, setChapterNumber] = useState<string>("");
  const [files, setFiles] = useState<FileList | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [chapterInfo, setChapterInfo] = useState<SeriesChapterInfo | null>(null);
  const [isLoadingChapterInfo, setIsLoadingChapterInfo] = useState(false);

  // Metadata toggle — when true, pickers are hidden and fields are NOT sent
  const [useSeriesMeta, setUseSeriesMeta] = useState(true);
  const [authorId, setAuthorId] = useState<number | null>(null);
  const [artistId, setArtistId] = useState<number | null>(null);
  const [studioId, setStudioId] = useState<number | null>(null);
  const [genreIds, setGenreIds] = useState<number[]>([]);

  // Upload mode & raws folder states
  const [uploadMode, setUploadMode] = useState<"file" | "raws">("file");
  const [rawsFolders, setRawsFolders] = useState<RawsFolderDto[]>([]);
  const [selectedRawsFolder, setSelectedRawsFolder] = useState<string>("");
  const [isLoadingRaws, setIsLoadingRaws] = useState(false);

  // Panel selection states
  // Tracciamo i file ESCLUSI (non quelli inclusi) per evitare qualsiasi
  // comparazione di dimensioni che possa mandare null per sbaglio.
  const [folderFiles, setFolderFiles] = useState<string[]>([]);
  const [excludedFiles, setExcludedFiles] = useState<Set<string>>(new Set());
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);

  // ── Fetch series ──────────────────────────────────────────────────────────

  useEffect(() => {
    const fetchSeries = async () => {
      setIsLoadingSeries(true);
      try {
        const { data } = await axiosInstance.get<SeriesItem[]>("/Series");
        setSeriesList(data);
        // Pre-select from query param
        if (querySeriesId && data.some((s) => String(s.id) === querySeriesId)) {
          setSelectedSeriesId(querySeriesId);
          fetchChapterInfo(Number(querySeriesId));
        }
      } catch {
        toast({ variant: "destructive", description: "Impossibile caricare la lista serie." });
      } finally {
        setIsLoadingSeries(false);
      }
    };
    fetchSeries();
  }, []); // intentionally omit querySeriesId — it's stable

  // ── Fetch raws folders when tab is activated ──────────────────────────────

  const handleSelectRawsTab = async () => {
    setUploadMode("raws");
    if (rawsFolders.length > 0) return; // already loaded
    setIsLoadingRaws(true);
    try {
      const { data } = await axiosInstance.get<RawsFolderDto[]>("/MangaFire/raws");
      setRawsFolders(data);
    } catch {
      toast({ variant: "destructive", description: "Impossibile caricare le cartelle raws." });
    } finally {
      setIsLoadingRaws(false);
    }
  };

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFiles(e.target.files && e.target.files.length > 0 ? e.target.files : null);
  };

  const handleSelectRawsFolder = async (folderName: string) => {
    // Se la stessa cartella è già selezionata non ricaricare:
    // l'utente potrebbe aver già escluso dei file.
    if (folderName === selectedRawsFolder) return;

    setSelectedRawsFolder(folderName);
    setFolderFiles([]);
    setExcludedFiles(new Set()); // nessuna esclusione al cambio cartella

    // Auto-detect chapter number from folder name: e.g. "series-name-ch42" → 42
    const match = folderName.match(/ch(\d+(?:\.\d+)?)/i);
    if (match) setChapterNumber(match[1]);

    // Load files for panel selection
    setIsLoadingFiles(true);
    try {
      const { data } = await axiosInstance.get<string[]>(`/MangaFire/raws/${encodeURIComponent(folderName)}/files`);
      setFolderFiles(data);
      // excludedFiles rimane vuoto → tutti inclusi per default
    } catch {
      toast({ variant: "destructive", description: "Impossibile caricare i file della cartella." });
    } finally {
      setIsLoadingFiles(false);
    }
  };

  // Toggling aggiunge/rimuove dal set dei FILE ESCLUSI
  const toggleFile = (fileName: string) => {
    setExcludedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(fileName)) next.delete(fileName); // era escluso → ri-includi
      else next.add(fileName);                        // era incluso → escludi
      return next;
    });
  };

  const toggleAllFiles = () => {
    if (excludedFiles.size === 0) {
      // Tutti inclusi → escludi tutti
      setExcludedFiles(new Set(folderFiles));
    } else {
      // Alcuni/tutti esclusi → re-includi tutti
      setExcludedFiles(new Set());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedSeriesId) {
      toast({ variant: "destructive", description: "Seleziona una serie." });
      return;
    }
    if (!chapterNumber || isNaN(Number(chapterNumber))) {
      toast({ variant: "destructive", description: "Inserisci un numero capitolo valido." });
      return;
    }

    // ── Upload from raws folder ──
    if (uploadMode === "raws") {
      if (!selectedRawsFolder) {
        toast({ variant: "destructive", description: "Seleziona una cartella raws." });
        return;
      }
      // includedFiles = tutti i file della cartella che NON sono esclusi
      const includedFiles = folderFiles.filter(f => !excludedFiles.has(f));
      if (includedFiles.length === 0) {
        toast({ variant: "destructive", description: "Seleziona almeno un panel da caricare." });
        return;
      }
      try {
        setIsSubmitting(true);
        // Se nessun file è escluso manda null (= carica tutto), altrimenti
        // manda la lista esplicita derivata da folderFiles (fonte autorevole).
        const includeFiles = excludedFiles.size === 0 ? null : includedFiles;

        // Toast di diagnostica: mostra cosa sarà inviato al server
        if (excludedFiles.size > 0) {
          toast({
            description: `Invio ${includedFiles.length} panel. Esclusi: ${Array.from(excludedFiles).join(", ")}`,
          });
        }

        const res = await axiosInstance.post(
          "/Chapters/upload-from-raws",
          {
            seriesId: parseInt(selectedSeriesId),
            chapterNumber: parseInt(chapterNumber),
            rawsFolderName: selectedRawsFolder,
            includeFiles,
          },
          { headers: { "Content-Type": "application/json" } }
        );
        const createdChapterId = res.data.id as number;
        toast({ description: "Upload completato! Avvio revisione…" });
        router.push(`/dashboard/revision/${createdChapterId}`);
      } catch (err: unknown) {
        toast({
          variant: "destructive",
          description: extractErrorMessage(err, "Errore imprevisto durante l'upload da raws."),
        });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // ── Upload from files ──
    if (!files || files.length === 0) {
      toast({ variant: "destructive", description: "Seleziona almeno un file immagine." });
      return;
    }

    try {
      setIsSubmitting(true);
      const formData = new FormData();
      formData.append("SeriesId", selectedSeriesId);
      formData.append("ChapterNumber", chapterNumber);
      Array.from(files).forEach((file) => formData.append("RawImages", file));

      // Only append metadata fields when the toggle is OFF
      if (!useSeriesMeta) {
        if (authorId !== null) formData.append("AuthorId", String(authorId));
        if (artistId !== null) formData.append("ArtistId", String(artistId));
        if (studioId !== null) formData.append("StudioId", String(studioId));
        genreIds.forEach((id) => formData.append("GenreIds", String(id)));
      }

      const res = await axiosInstance.post("/Chapters/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const createdChapterId = res.data.id as number;
      toast({ description: "Upload completato! Avvio revisione…" });
      router.push(`/dashboard/revision/${createdChapterId}`);
    } catch (err: unknown) {
      toast({
        variant: "destructive",
        description: extractErrorMessage(err, "Errore imprevisto durante l'upload."),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const fetchChapterInfo = async (seriesId: number) => {
    setIsLoadingChapterInfo(true);
    try {
      const { data } = await axiosInstance.get<SeriesChapterInfo>(`/Series/${seriesId}/chapters/info`);
      setChapterInfo(data);
      if (!chapterNumber && data.lastChapterNumber != null) {
        setChapterNumber(String(data.lastChapterNumber + 1));
      }
    } catch {
      setChapterInfo(null);
    } finally {
      setIsLoadingChapterInfo(false);
    }
  };

  // ── Derive back URL ───────────────────────────────────────────────────────

  const backUrl = isSeriesLocked ? `/dashboard/chapters/${querySeriesId}` : "/dashboard";

  const backLabel = isSeriesLocked ? "Torna alla serie" : "Dashboard";

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="py-16 text-white">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-orange-500 to-transparent" />

      <div className="max-w-2xl mx-auto px-6 py-12 flex flex-col gap-10">
        {/* Header */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => router.push(backUrl)}
            className="flex items-center gap-2 text-sm text-zinc-500 hover:text-white transition-colors mb-4 w-fit"
          >
            <ArrowLeft className="h-4 w-4" /> {backLabel}
          </button>
          <div className="flex items-center gap-2">
            <div className="w-1 h-5 bg-orange-500 rounded-full" />
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-500">Upload</p>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Carica RAW del Capitolo</h1>
          <p className="text-sm text-zinc-500">Seleziona la serie, il numero del capitolo e le immagini RAW da caricare.</p>
        </div>

        {/* Form card */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-7 bg-zinc-950 border border-zinc-800/60 rounded-2xl p-6 sm:p-8 shadow-[0_0_60px_rgba(0,0,0,0.5)]"
        >
          {/* Series select */}
          <div className="flex flex-col gap-2">
            <Label className="text-sm font-semibold">Serie{isSeriesLocked && " (pre-selezionata)"}</Label>
            {isLoadingSeries ? (
              <div className="flex items-center gap-2 text-zinc-500 text-sm py-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Caricamento serie…
              </div>
            ) : (
              <Popover open={seriesOpen} onOpenChange={isSeriesLocked ? undefined : setSeriesOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={seriesOpen}
                    disabled={isSeriesLocked}
                    className={`w-full justify-between h-10 bg-zinc-900 border-zinc-800 focus:ring-orange-500/40 ${
                      isSeriesLocked ? "opacity-70 cursor-not-allowed" : ""
                    }`}
                  >
                    {selectedSeriesId ? seriesList.find((s) => String(s.id) === selectedSeriesId)?.title : "Seleziona o cerca una serie…"}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0 bg-zinc-950 border-zinc-800">
                  <Command>
                    <CommandInput placeholder="Cerca serie..." className="border-none focus:ring-0" />
                    <CommandList>
                      <CommandEmpty>Nessuna serie trovata.</CommandEmpty>
                      <CommandGroup>
                        {seriesList.map((series) => (
                          <CommandItem
                            key={series.id}
                            value={series.title} // Importante per la ricerca
                            onSelect={() => {
                              setSelectedSeriesId(String(series.id));
                              setSeriesOpen(false);
                              fetchChapterInfo(series.id);
                            }}
                            className="cursor-pointer"
                          >
                            <Check className={`mr-2 h-4 w-4 ${selectedSeriesId === String(series.id) ? "opacity-100 text-orange-500" : "opacity-0"}`} />
                            {series.title}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            )}
            {isSeriesLocked && (
              <p className="text-xs text-zinc-600 flex items-center gap-1.5">
                <Info className="h-3 w-3 flex-shrink-0" />
                La serie è stata pre-selezionata. Rimuovi il parametro dall&apos;URL per cambiarla.
              </p>
            )}
          </div>

          {/* Chapter number */}
          <div className="flex flex-col gap-2">
            <Label className="text-sm font-semibold">Numero Capitolo</Label>
            <Input
              type="number"
              placeholder="es. 42"
              value={chapterNumber}
              onChange={(e) => setChapterNumber(e.target.value)}
              className="h-10 bg-zinc-900 border-zinc-800 focus-visible:ring-orange-500/40"
              min={1}
            />
          </div>

          {chapterInfo && (
            <p className="text-xs text-zinc-600 mt-1">
              Capitoli esistenti:{" "}
              {chapterInfo.totalChapters === 0
                ? "nessuno (questo sarà il primo)."
                : `totali ${chapterInfo.totalChapters}, ultimo n. ${chapterInfo.lastChapterNumber}.`}
            </p>
          )}

          {/* Metadata toggle */}
          <div className="flex flex-col gap-4 pt-1">
            <div className="flex items-center gap-2">
              <div className="h-px flex-1 bg-zinc-800" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-600 px-2">Metadati</span>
              <div className="h-px flex-1 bg-zinc-800" />
            </div>

            {/* Toggle row */}
            <button
              type="button"
              onClick={() => setUseSeriesMeta((v) => !v)}
              className={`flex items-center justify-between w-full p-3.5 rounded-xl border transition-all duration-200 ${
                useSeriesMeta ? "bg-orange-500/10 border-orange-500/25 text-orange-300" : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700"
              }`}
            >
              <div className="flex flex-col gap-0.5 text-left">
                <span className="text-sm font-bold">{useSeriesMeta ? "Usa metadati della serie" : "Usa metadati personalizzati"}</span>
                <span className="text-xs opacity-70">
                  {useSeriesMeta
                    ? "I pickers sono nascosti — i metadati della serie verranno usati automaticamente."
                    : "Specifica autore, artista, studio e generi per questo capitolo."}
                </span>
              </div>
              {/* Toggle pill */}
              <div
                className={`w-10 h-5 rounded-full flex-shrink-0 relative transition-colors duration-200 ml-4 ${
                  useSeriesMeta ? "bg-orange-500" : "bg-zinc-700"
                }`}
              >
                <div
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${
                    useSeriesMeta ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </div>
            </button>

            {/* Custom pickers — shown only when toggle is OFF */}
            {!useSeriesMeta && (
              <div className="flex flex-col gap-4">
                <AuthorPicker value={authorId} onChange={setAuthorId} label="Autore" placeholder="Seleziona o crea autore…" />
                <ArtistPicker value={artistId} onChange={setArtistId} label="Artista" placeholder="Seleziona o crea artista…" />
                <StudioPicker value={studioId} onChange={setStudioId} label="Studio" placeholder="Seleziona o crea studio…" />
                <GenreMultiSelect value={genreIds} onChange={setGenreIds} label="Generi" placeholder="Seleziona generi…" />
              </div>
            )}
          </div>

          {/* File upload — tabbed */}
          <div className="flex flex-col gap-3">
            <Label className="text-sm font-semibold">Immagini RAW</Label>

            {/* Tab switcher */}
            <div className="flex rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900/50 p-1 gap-1">
              <button
                type="button"
                onClick={() => setUploadMode("file")}
                className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-semibold transition-colors ${
                  uploadMode === "file"
                    ? "bg-zinc-800 text-white shadow"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <ImagePlus className="h-4 w-4 flex-shrink-0" />
                Carica da file
              </button>
              <button
                type="button"
                onClick={handleSelectRawsTab}
                className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-semibold transition-colors ${
                  uploadMode === "raws"
                    ? "bg-zinc-800 text-white shadow"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <Flame className="h-4 w-4 flex-shrink-0 text-orange-400" />
                Da MangaFire
              </button>
            </div>

            {/* Tab: Carica da file */}
            {uploadMode === "file" && (
              <label
                htmlFor="raw-upload"
                className={`flex flex-col items-center justify-center gap-3 h-36 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
                  files && files.length > 0 ? "border-orange-500/50 bg-orange-500/5" : "border-zinc-800 hover:border-zinc-700 hover:bg-white/[0.02]"
                }`}
              >
                <ImagePlus className={`h-8 w-8 ${files && files.length > 0 ? "text-orange-400" : "text-zinc-600"}`} />
                <span className="text-sm text-zinc-500 text-center px-4">
                  {files && files.length > 0 ? `${files.length} file selezionat${files.length === 1 ? "o" : "i"}` : "Clicca o trascina le immagini RAW qui"}
                </span>
                <input id="raw-upload" type="file" multiple accept="image/*" className="sr-only" onChange={handleFileChange} />
              </label>
            )}

            {/* Tab: Da MangaFire (raws folders) */}
            {uploadMode === "raws" && (
              <div className="flex flex-col gap-3">
                {/* Folder list */}
                {isLoadingRaws ? (
                  <div className="flex items-center justify-center gap-2 h-36 text-zinc-500 text-sm border border-zinc-800 rounded-xl">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Caricamento cartelle…
                  </div>
                ) : rawsFolders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 h-36 text-zinc-600 text-sm border border-dashed border-zinc-800 rounded-xl">
                    <Database className="h-8 w-8 opacity-40" />
                    <p>Nessuna cartella raws trovata sul server.</p>
                    <p className="text-xs text-zinc-700">Scarica prima i capitoli dalla pagina Import.</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1 max-h-40 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900/30 p-1">
                    {rawsFolders.map((folder) => {
                      const isSelected = selectedRawsFolder === folder.name;
                      return (
                        <button
                          key={folder.name}
                          type="button"
                          onClick={() => handleSelectRawsFolder(folder.name)}
                          className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-colors ${
                            isSelected
                              ? "bg-orange-500/15 border border-orange-500/30 text-orange-300"
                              : "hover:bg-zinc-800/60 text-zinc-300 border border-transparent"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-colors ${
                                isSelected ? "border-orange-500 bg-orange-500" : "border-zinc-600"
                              }`}
                            >
                              {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                            </div>
                            <span className="text-xs font-mono truncate">{folder.name}</span>
                          </div>
                          <span className="flex-shrink-0 text-xs text-zinc-500 ml-3">{folder.fileCount} file</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Panel selection grid — shown after folder is picked */}
                {selectedRawsFolder && (
                  <div className="flex flex-col gap-2 pt-1">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
                        <LayoutGrid className="h-3.5 w-3.5" />
                        Seleziona panel da importare
                      </div>
                      {folderFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={toggleAllFiles}
                          className="text-xs text-zinc-500 hover:text-orange-400 transition-colors"
                        >
                          {excludedFiles.size === 0 ? "Deseleziona tutti" : "Seleziona tutti"}
                        </button>
                      )}
                    </div>

                    {isLoadingFiles ? (
                      <div className="flex items-center justify-center gap-2 h-24 text-zinc-500 text-sm border border-zinc-800 rounded-xl">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Caricamento panel…
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 max-h-72 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900/20 p-2">
                          {folderFiles.map((fileName) => {
                            const isExcluded = excludedFiles.has(fileName);
                            const imgUrl = `/uploads/raws/${encodeURIComponent(selectedRawsFolder)}/${encodeURIComponent(fileName)}`;
                            return (
                              <button
                                key={fileName}
                                type="button"
                                onClick={() => toggleFile(fileName)}
                                className={`relative rounded-lg overflow-hidden aspect-[3/4] border-2 transition-all ${
                                  isExcluded
                                    ? "border-zinc-700 opacity-40 hover:opacity-60"
                                    : "border-orange-500 ring-1 ring-orange-500/40"
                                }`}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={imgUrl}
                                  alt={fileName}
                                  className="w-full h-full object-cover"
                                  loading="lazy"
                                />
                                {/* Checkbox overlay */}
                                <div className={`absolute top-1 right-1 w-4 h-4 rounded-full flex items-center justify-center transition-colors ${
                                  isExcluded ? "bg-zinc-800/80" : "bg-orange-500"
                                }`}>
                                  {!isExcluded && <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />}
                                </div>
                                {/* File name */}
                                <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-1 py-0.5">
                                  <p className="text-[9px] text-zinc-300 truncate font-mono">{fileName}</p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        {/* Contatore + lista esclusi */}
                        <div className="flex flex-col gap-1 px-1">
                          <p className="text-xs text-zinc-600">
                            {folderFiles.length - excludedFiles.size} / {folderFiles.length} panel selezionati
                          </p>
                          {excludedFiles.size > 0 && (
                            <p className="text-xs text-amber-500/80">
                              Esclusi: {Array.from(excludedFiles).join(", ")}
                            </p>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Submit */}
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-12 text-base font-bold gap-2 bg-orange-500 hover:bg-orange-400 text-black shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all"
          >
            {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
            {isSubmitting ? "Caricamento in corso…" : "Carica Capitolo"}
          </Button>
        </form>
      </div>
    </div>
  );
}
