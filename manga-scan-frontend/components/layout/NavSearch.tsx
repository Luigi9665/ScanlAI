"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, X, Loader2, BookOpen, ChevronRight } from "lucide-react";
import axios from "axios";
import { axiosInstance } from "@/lib/axios";
import { SeriesResponse, SeriesStatus } from "@/types/models";
import { toImageUrl } from "@/lib/image";

/* ------------------------------------------------------------------ */
/* Types                                                                 */
/* ------------------------------------------------------------------ */

interface SearchApiResponse {
  items: SeriesResponse[];
  totalItems: number;
}

/* ------------------------------------------------------------------ */
/* Constants                                                             */
/* ------------------------------------------------------------------ */

const STATUS_LABEL: Record<SeriesStatus, string> = {
  [SeriesStatus.Ongoing]: "In corso",
  [SeriesStatus.Completed]: "Completa",
  [SeriesStatus.Paused]: "In pausa",
  [SeriesStatus.Dropped]: "Abbandonata",
};

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 350;
const PAGE_SIZE = 5;

/* ------------------------------------------------------------------ */
/* NavSearch Component                                                   */
/* ------------------------------------------------------------------ */

export default function NavSearch() {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SeriesResponse[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  /* ---- Debounced API fetch ---- */
  useEffect(() => {
    if (query.trim().length < MIN_QUERY_LENGTH) {
      setResults([]);
      setTotalItems(0);
      setHasError(false);
      setDropdownOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      abortRef.current = new AbortController();

      setLoading(true);
      setHasError(false);
      setDropdownOpen(true);

      try {
        const { data } = await axiosInstance.get<SearchApiResponse>("publicreader/search", {
          params: { Title: query.trim(), PageSize: PAGE_SIZE },
          signal: abortRef.current.signal,
        });
        setResults(data.items ?? []);
        setTotalItems(data.totalItems ?? 0);
      } catch (err) {
        if (axios.isCancel(err)) return;
        setHasError(true);
        setResults([]);
        setTotalItems(0);
      } finally {
        setLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query]);

  /* ---- Close desktop dropdown on outside click ---- */
  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  /* ---- Global Escape to close ---- */
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setDropdownOpen(false);
      setMobileOpen(false);
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, []);

  /* ---- Auto-focus mobile input when overlay opens ---- */
  useEffect(() => {
    if (!mobileOpen) return;
    const t = setTimeout(() => mobileInputRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [mobileOpen]);

  /* ---- Prevent body scroll while mobile overlay is open ---- */
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  /* ---- Handlers ---- */
  const navigateToSeries = useCallback(
    (id: number) => {
      router.push(`/series/${id}`);
      setDropdownOpen(false);
      setMobileOpen(false);
      setQuery("");
      setResults([]);
    },
    [router],
  );

  const clearQuery = useCallback(() => {
    setQuery("");
    setResults([]);
    setDropdownOpen(false);
    desktopInputRef.current?.focus();
  }, []);

  const navigateToExplore = useCallback(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    router.push(`/library?title=${encodeURIComponent(trimmed)}`);
    setDropdownOpen(false);
    setMobileOpen(false);
  }, [query, router]);

  const closeMobile = useCallback(() => {
    setMobileOpen(false);
    setQuery("");
    setResults([]);
    setDropdownOpen(false);
  }, []);

  /* ---------------------------------------------------------------- */
  /* Shared results list                                                */
  /* ---------------------------------------------------------------- */

  const ResultsList = ({ mobile = false }: { mobile?: boolean }) => {
    if (!dropdownOpen) return null;

    const itemPadding = mobile ? "px-4 py-3" : "px-3 py-2.5";
    const coverSize = mobile ? "w-10 h-14" : "w-9 h-12";

    return (
      <>
        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-zinc-500">
            <Loader2 className="w-4 h-4 animate-spin text-orange-500" aria-hidden="true" />
            <span>Ricerca in corso…</span>
          </div>
        )}

        {/* Network error */}
        {!loading && hasError && (
          <div className="px-4 py-5 text-center">
            <p className="text-sm text-zinc-500">Impossibile raggiungere il server.</p>
            <p className="mt-0.5 text-xs text-zinc-600">Controlla la connessione e riprova.</p>
          </div>
        )}

        {/* No results */}
        {!loading && !hasError && results.length === 0 && (
          <div className="px-4 py-5 text-center">
            <p className="text-sm text-zinc-500">Nessun risultato per &ldquo;{query}&rdquo;</p>
          </div>
        )}

        {/* Result rows */}
        {!loading && !hasError && results.length > 0 && (
          <>
            <ul role="listbox" aria-label="Serie trovate" className="divide-y divide-zinc-800/40">
              {results.map((series) => (
                <li key={series.id} role="option" aria-selected={false}>
                  <button
                    onClick={() => navigateToSeries(series.id)}
                    className={`w-full flex items-center gap-3 ${itemPadding} text-left transition-colors hover:bg-white/5 active:bg-white/10 focus-visible:outline-none focus-visible:bg-white/5`}
                  >
                    {/* Cover thumbnail */}
                    <div className={`${coverSize} flex-shrink-0 overflow-hidden rounded-md border border-zinc-700/50 bg-zinc-800`}>
                      {series.coverImagePath ? (
                        <img
                          src={toImageUrl(series.coverImagePath)}
                          alt=""
                          aria-hidden="true"
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <BookOpen className="w-4 h-4 text-zinc-600" aria-hidden="true" />
                        </div>
                      )}
                    </div>

                    {/* Title + genres */}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{series.title}</p>
                      {series.genres.length > 0 && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-1">
                          {series.genres.slice(0, 2).map((genre) => (
                            <span key={genre} className="rounded border border-zinc-700/40 bg-zinc-800/80 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                              {genre}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Status badge (hidden on very small mobile) */}
                    <span className="hidden flex-shrink-0 text-[10px] text-zinc-500 sm:block">{STATUS_LABEL[series.status]}</span>
                  </button>
                </li>
              ))}
            </ul>

            {/* "View all" footer */}
            <div className={`border-t border-zinc-800/40 ${mobile ? "px-4 py-3" : "px-3 py-2"}`}>
              <button
                onClick={navigateToExplore}
                className={`flex w-full items-center justify-between transition-colors focus-visible:outline-none focus-visible:text-orange-400 ${
                  mobile ? "text-sm text-zinc-400 hover:text-orange-400 active:text-orange-400" : "text-xs text-zinc-400 hover:text-orange-400"
                }`}
              >
                <span>
                  Vedi tutti i risultati
                  {totalItems > PAGE_SIZE && <span className="ml-1 text-zinc-600">({totalItems} trovati)</span>}
                </span>
                <ChevronRight className={mobile ? "w-4 h-4" : "w-3.5 h-3.5"} aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </>
    );
  };

  /* ---------------------------------------------------------------- */
  /* Render                                                             */
  /* ---------------------------------------------------------------- */

  return (
    <>
      {/* ════════════════════════════════════════════════════════════
          DESKTOP — inline pill search bar (md+)
          ════════════════════════════════════════════════════════════ */}
      <div ref={containerRef} className="relative hidden md:block w-52 lg:w-64">
        {/* Input row */}
        <div
          className={`flex items-center gap-2 rounded-xl border bg-zinc-900 px-3 py-1.5 transition-all duration-200 ${
            dropdownOpen ? "border-orange-500/40 ring-1 ring-orange-500/20" : "border-zinc-800 hover:border-zinc-700"
          }`}
        >
          <Search className="h-3.5 w-3.5 flex-shrink-0 text-zinc-500" aria-hidden="true" />
          <input
            ref={desktopInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => {
              if (query.length >= MIN_QUERY_LENGTH) setDropdownOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") navigateToExplore();
            }}
            placeholder="Cerca serie…"
            aria-label="Cerca serie manga"
            aria-expanded={dropdownOpen}
            aria-haspopup="listbox"
            aria-autocomplete="list"
            className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-zinc-600 outline-none"
          />

          {/* Trailing: spinner OR clear button */}
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 flex-shrink-0 animate-spin text-orange-500" aria-hidden="true" />
          ) : query ? (
            <button
              onClick={clearQuery}
              aria-label="Cancella ricerca"
              className="flex h-4 w-4 flex-shrink-0 items-center justify-center text-zinc-500 transition-colors hover:text-zinc-300 focus-visible:outline-none focus-visible:text-zinc-300"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {/* Desktop dropdown */}
        {dropdownOpen && (
          <div
            aria-live="polite"
            className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-zinc-800/60 bg-zinc-950/95 shadow-2xl shadow-black/60 backdrop-blur-xl"
          >
            <ResultsList />
          </div>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════════
          MOBILE — icon trigger (< md)
          ════════════════════════════════════════════════════════════ */}
      <button
        onClick={() => setMobileOpen(true)}
        aria-label="Apri ricerca"
        aria-expanded={mobileOpen}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 md:hidden"
      >
        <Search className="h-4 w-4" aria-hidden="true" />
      </button>

      {/* ════════════════════════════════════════════════════════════
          MOBILE overlay (full-screen)
          ════════════════════════════════════════════════════════════ */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ricerca serie"
        className={`fixed inset-0 z-[60] md:hidden transition-all duration-300 ${mobileOpen ? "visible" : "invisible"}`}
      >
        {/* Scrim */}
        <div
          className={`absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-300 ${mobileOpen ? "opacity-100" : "opacity-0"}`}
          onClick={closeMobile}
          aria-hidden="true"
        />

        {/* Panel — slides down from top */}
        <div
          className={`relative w-full bg-zinc-950 border-b border-zinc-800/50 shadow-2xl shadow-black/60 transition-transform duration-300 ease-in-out ${
            mobileOpen ? "translate-y-0" : "-translate-y-full"
          }`}
        >
          {/* Search input row */}
          <div className="flex items-center gap-3 px-4 py-4">
            <Search className="h-5 w-5 flex-shrink-0 text-zinc-500" aria-hidden="true" />
            <input
              ref={mobileInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") navigateToExplore();
              }}
              placeholder="Cerca serie manga…"
              aria-label="Cerca serie manga"
              aria-expanded={dropdownOpen}
              aria-haspopup="listbox"
              aria-autocomplete="list"
              className="min-w-0 flex-1 bg-transparent text-base text-white placeholder-zinc-600 outline-none"
            />
            {loading && <Loader2 className="h-4 w-4 flex-shrink-0 animate-spin text-orange-500" aria-hidden="true" />}
            <button
              onClick={closeMobile}
              aria-label="Chiudi ricerca"
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Mobile results (flow in-panel, scrollable) */}
          {dropdownOpen && (
            <div aria-live="polite" className="max-h-[60vh] overflow-y-auto border-t border-zinc-800/40">
              <ResultsList mobile />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
