"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BookOpen, ChevronLeft, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { axiosInstance } from "@/lib/axios";
import SearchFilters from "@/components/library/search-filters";
import SeriesCard from "@/components/library/series-card";

/* ------------------------------------------------------------------ */
/* Types                                                                 */
/* ------------------------------------------------------------------ */

interface SearchSeriesItem {
  id: number;
  title: string;
  coverImagePath: string;
  genres: string[];
  status: string;
  publishedChaptersCount: number;
}

interface SearchResponse {
  items: SearchSeriesItem[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface FilterState {
  title: string;
  genres: string[];
  status: string;
  authorId: string;
  artistId: string;
  studioId: string;
}

export interface NamedEntity {
  id: number;
  name: string;
}

/* ------------------------------------------------------------------ */
/* Constants / variants                                                  */
/* ------------------------------------------------------------------ */

const DEFAULT_FILTERS: FilterState = {
  title: "",
  genres: [],
  status: "",
  authorId: "",
  artistId: "",
  studioId: "",
};

const PAGE_SIZE = 24;

const gridContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.04, delayChildren: 0.05 } },
};

const gridItem = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

/* ------------------------------------------------------------------ */
/* Helpers                                                               */
/* ------------------------------------------------------------------ */

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function SkeletonCard() {
  return (
    <div className="animate-pulse">
      <div className="bg-zinc-800 rounded-xl aspect-[3/4] mb-3" />
      <div className="bg-zinc-800 rounded h-3.5 w-4/5 mb-2" />
      <div className="bg-zinc-800 rounded h-3 w-1/2" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pagination helper                                                     */
/* ------------------------------------------------------------------ */

function getPageNumbers(page: number, totalPages: number): (number | "...")[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages: (number | "...")[] = [1];
  if (page > 3) pages.push("...");
  for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
    pages.push(i);
  }
  if (page < totalPages - 2) pages.push("...");
  pages.push(totalPages);
  return pages;
}

/* ------------------------------------------------------------------ */
/* Main content (needs Suspense for useSearchParams)                    */
/* ------------------------------------------------------------------ */

function LibraryContent() {
  const searchParams = useSearchParams();

  /* ---- Metadata ---- */
  const [genres, setGenres] = useState<NamedEntity[]>([]);
  const [authors, setAuthors] = useState<NamedEntity[]>([]);
  const [artists, setArtists] = useState<NamedEntity[]>([]);
  const [studios, setStudios] = useState<NamedEntity[]>([]);
  const [metaLoaded, setMetaLoaded] = useState(false);

  /* ---- Pending name→ID resolution ---- */
  const [pendingAuthorName, setPendingAuthorName] = useState<string | null>(null);
  const [pendingArtistName, setPendingArtistName] = useState<string | null>(null);
  const [pendingStudioName, setPendingStudioName] = useState<string | null>(null);

  /* ---- Filter + pagination ---- */
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<SearchSeriesItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [paramsInit, setParamsInit] = useState(false);

  /* ---- Init filters from URL params (once) ---- */
  useEffect(() => {
    if (paramsInit) return;
    const title = searchParams.get("title") ?? "";
    const genresParam = searchParams.get("genres");
    const parsedGenres = genresParam
      ? genresParam
          .split(",")
          .map((g) => g.trim())
          .filter(Boolean)
      : [];
    const status = searchParams.get("status") ?? "";
    const authorName = searchParams.get("author");
    const artistName = searchParams.get("artist");
    const studioName = searchParams.get("studio");

    setFilters((prev) => ({ ...prev, title, genres: parsedGenres, status }));
    if (authorName) setPendingAuthorName(authorName);
    if (artistName) setPendingArtistName(artistName);
    if (studioName) setPendingStudioName(studioName);
    setParamsInit(true);
  }, [searchParams, paramsInit]);

  /* ---- Load metadata ---- */
  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const [g, a, ar, st] = await Promise.all([
          axiosInstance.get<NamedEntity[]>("Metadata/genres"),
          axiosInstance.get<NamedEntity[]>("Metadata/authors"),
          axiosInstance.get<NamedEntity[]>("Metadata/artists"),
          axiosInstance.get<NamedEntity[]>("Metadata/studios"),
        ]);
        setGenres(g.data);
        setAuthors(a.data);
        setArtists(ar.data);
        setStudios(st.data);
      } catch (e) {
        console.error("Failed to fetch metadata", e);
      } finally {
        setMetaLoaded(true);
      }
    };
    fetchMeta();
  }, []);

  /* ---- Resolve pending names once metadata is available ---- */
  useEffect(() => {
    if (!metaLoaded) return;
    const updates: Partial<FilterState> = {};

    if (pendingAuthorName) {
      const found = authors.find((a) => a.name.toLowerCase() === pendingAuthorName.toLowerCase());
      if (found) updates.authorId = String(found.id);
      setPendingAuthorName(null);
    }
    if (pendingArtistName) {
      const found = artists.find((a) => a.name.toLowerCase() === pendingArtistName.toLowerCase());
      if (found) updates.artistId = String(found.id);
      setPendingArtistName(null);
    }
    if (pendingStudioName) {
      const found = studios.find((s) => s.name.toLowerCase() === pendingStudioName.toLowerCase());
      if (found) updates.studioId = String(found.id);
      setPendingStudioName(null);
    }

    if (Object.keys(updates).length > 0) {
      setFilters((prev) => ({ ...prev, ...updates }));
    }
  }, [metaLoaded, authors, artists, studios, pendingAuthorName, pendingArtistName, pendingStudioName]);

  /* ---- Debounced title ---- */
  const debouncedTitle = useDebounce(filters.title, 400);

  /* ---- Fetch series ---- */
  const fetchSeries = useCallback(async (f: FilterState, p: number) => {
    setLoading(true);
    try {
      const params: Record<string, unknown> = { Page: p, PageSize: PAGE_SIZE };
      if (f.title) params.Title = f.title;
      if (f.genres.length > 0) params.Genres = f.genres;
      if (f.status) params.Status = f.status;
      if (f.authorId) params.AuthorId = f.authorId;
      if (f.artistId) params.ArtistId = f.artistId;
      if (f.studioId) params.StudioId = f.studioId;

      const { data } = await axiosInstance.get<SearchResponse>("PublicReader/search", { params });
      setItems(data.items);
      setTotalPages(data.totalPages);
      setTotalItems(data.totalItems);
    } catch (e) {
      console.error("Library fetch failed", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSeries({ ...filters, title: debouncedTitle }, page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedTitle, filters.genres, filters.status, filters.authorId, filters.artistId, filters.studioId, page]);

  const handleFilterChange = (newFilters: FilterState) => {
    setFilters(newFilters);
    setPage(1);
  };

  const goToPage = (p: number) => {
    if (p < 1 || p > totalPages) return;
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /* ---------------------------------------------------------------- */
  /* Render                                                             */
  /* ---------------------------------------------------------------- */

  return (
    <div className="relative min-h-screen overflow-hidden bg-zinc-950">
      {/* Ambient glow — consistent with home sections */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background: "radial-gradient(ellipse 70% 40% at 50% 0%, rgba(249,115,22,0.07) 0%, transparent 100%)",
        }}
      />

      {/* Page header */}
      <div className="relative border-b border-zinc-800/60 bg-zinc-950/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="flex items-end justify-between gap-4 flex-wrap"
          >
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-orange-500/40 bg-orange-500/10 px-3 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-orange-400 animate-pulse" />
                <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-orange-300">Catalogo Manga / Manhwa</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">Libreria</h1>
              <p className="text-zinc-400 text-sm">
                {totalItems > 0 ? `${totalItems.toLocaleString("it-IT")} serie disponibili` : "Esplora il catalogo completo"}
              </p>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Body */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar filters */}
          <SearchFilters filters={filters} onChange={handleFilterChange} genres={genres} authors={authors} artists={artists} studios={studios} />

          {/* Main content */}
          <div className="flex-1 min-w-0">
            {/* Grid */}
            <AnimatePresence mode="wait">
              {loading ? (
                <div key="skeleton" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4 sm:gap-5">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <SkeletonCard key={i} />
                  ))}
                </div>
              ) : (
                <motion.div
                  key="grid"
                  variants={gridContainer}
                  initial="hidden"
                  animate="visible"
                  className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4 sm:gap-5"
                >
                  {items.map((series) => (
                    <motion.div key={series.id} variants={gridItem}>
                      <SeriesCard series={series} />
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Empty state */}
            {!loading && items.length === 0 && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="flex flex-col items-center justify-center py-24 text-center"
              >
                <div className="w-16 h-16 bg-zinc-900 rounded-2xl flex items-center justify-center mb-4 border border-orange-500/30 shadow-lg shadow-orange-500/10">
                  <BookOpen className="w-8 h-8 text-orange-400" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">Nessun risultato</h3>
                <p className="text-zinc-400 text-sm max-w-sm">Nessuna serie corrisponde ai filtri selezionati. Prova a modificare i criteri di ricerca.</p>
              </motion.div>
            )}

            {/* Pagination */}
            {totalPages > 1 && !loading && (
              <div className="flex items-center justify-center gap-1.5 mt-12">
                <button
                  onClick={() => goToPage(page - 1)}
                  disabled={page === 1}
                  className="w-9 h-9 flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {getPageNumbers(page, totalPages).map((p, i) =>
                  p === "..." ? (
                    <span key={`dots-${i}`} className="w-9 h-9 flex items-center justify-center text-zinc-600 text-sm">
                      ···
                    </span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => goToPage(p as number)}
                      className={`w-9 h-9 flex items-center justify-center rounded-xl text-sm font-semibold transition-all duration-200 ${
                        page === p
                          ? "bg-orange-500 text-black border border-orange-500"
                          : "bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
                      }`}
                    >
                      {p}
                    </button>
                  ),
                )}

                <button
                  onClick={() => goToPage(page + 1)}
                  disabled={page === totalPages}
                  className="w-9 h-9 flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Export with Suspense boundary (required for useSearchParams)         */
/* ------------------------------------------------------------------ */

export default function LibraryPage() {
  return (
    <Suspense>
      <LibraryContent />
    </Suspense>
  );
}
