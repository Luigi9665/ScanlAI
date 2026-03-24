"use client";

/**
 * SearchFilters — pannello filtri per la Library
 *
 * Struttura:
 * - Desktop: sidebar sticky con scroll interno, max-height viewport
 * - Mobile: drawer toggle con contenuto scrollabile (senza rompere la pagina)
 *
 * Pattern implementati:
 * - GenrePicker: multi-select + ricerca rapida, dropdown custom con scroll interno
 * - EntityCombobox: single-select + ricerca per nome (autore/artista/studio)
 * - Click-outside e ESC per chiudere i dropdown
 * - Badge riepilogo filtri attivi in cima al pannello
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Filter, Search, SlidersHorizontal, X } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Types (specchiati da page.tsx, non importati per evitare coupling)  */
/* ------------------------------------------------------------------ */

interface FilterState {
  title: string;
  genres: string[]; // nomi, non ID
  status: string;
  authorId: string;
  artistId: string;
  studioId: string;
}

interface NamedEntity {
  id: number;
  name: string;
}

interface SearchFiltersProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  genres: NamedEntity[]; // lista completa disponibile
  authors: NamedEntity[];
  artists: NamedEntity[];
  studios: NamedEntity[];
}

/* ------------------------------------------------------------------ */
/* Hook: click outside                                                   */
/* ------------------------------------------------------------------ */

function useClickOutside<T extends HTMLElement>(callback: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) callback();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [callback]);
  return ref;
}

/* ------------------------------------------------------------------ */
/* GenrePicker — multi-select con ricerca e dropdown scrollabile        */
/* ------------------------------------------------------------------ */

interface GenrePickerProps {
  genres: NamedEntity[];
  selected: string[]; // nomi selezionati
  onChange: (selected: string[]) => void;
}

function GenrePicker({ genres, selected, onChange }: GenrePickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  // Apri automaticamente se ci sono generi pre-selezionati da URL (UX: l'utente vede subito cosa è attivo)
  // ma solo al primo render, non ad ogni cambio
  const didAutoOpen = useRef(false);
  useEffect(() => {
    if (!didAutoOpen.current && selected.length > 0) {
      // Non auto-aprire: mostriamo i badge attivi senza aprire il pannello
      didAutoOpen.current = true;
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const containerRef = useClickOutside<HTMLDivElement>(() => setOpen(false));

  // ESC chiude il dropdown
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open]);

  const filtered = query.trim()
    ? genres.filter((g) => g.name.toLowerCase().includes(query.toLowerCase()))
    : genres;

  const toggle = (name: string) => {
    onChange(selected.includes(name) ? selected.filter((s) => s !== name) : [...selected, name]);
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all duration-200 ${
          open
            ? "border-orange-500/60 bg-orange-500/5 text-white"
            : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700"
        }`}
      >
        <span className="flex items-center gap-2">
          <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          {selected.length === 0 ? (
            <span className="text-zinc-500">Scegli generi…</span>
          ) : (
            <span className="text-orange-400 font-semibold">
              {selected.length} {selected.length === 1 ? "genere" : "generi"} selezionati
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {/* Badge generi attivi (visibili sempre sotto il trigger) */}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {selected.map((name) => (
            <span
              key={name}
              className="inline-flex items-center gap-1 text-[11px] font-semibold bg-orange-500/15 text-orange-400 border border-orange-500/30 px-2 py-0.5 rounded-md"
            >
              {name}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); toggle(name); }}
                className="hover:text-orange-200 transition-colors"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Dropdown */}
      {open && (
        <div className="absolute left-0 right-0 top-full mt-2 z-50 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl shadow-black/60 overflow-hidden">
          {/* Search input */}
          <div className="p-2 border-b border-zinc-800">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500 pointer-events-none" />
              <input
                autoFocus
                type="text"
                placeholder="Cerca genere…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 focus:border-orange-500/50 text-white placeholder-zinc-600 text-xs rounded-lg pl-8 pr-3 py-2 outline-none transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Scrollable list — max-h fissa, scroll interno */}
          <div className="overflow-y-auto max-h-52 custom-scrollbar">
            {filtered.length === 0 ? (
              <p className="text-zinc-600 text-xs text-center py-4">Nessun genere trovato</p>
            ) : (
              filtered.map((genre) => {
                const isSelected = selected.includes(genre.name);
                return (
                  <button
                    key={genre.id}
                    type="button"
                    onClick={() => toggle(genre.name)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-sm transition-colors duration-150 ${
                      isSelected
                        ? "bg-orange-500/10 text-orange-400"
                        : "text-zinc-300 hover:bg-zinc-900 hover:text-white"
                    }`}
                  >
                    <span>{genre.name}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          {/* Footer con clear */}
          {selected.length > 0 && (
            <div className="border-t border-zinc-800 p-2">
              <button
                type="button"
                onClick={() => onChange([])}
                className="w-full text-xs text-zinc-500 hover:text-red-400 py-1.5 transition-colors text-center"
              >
                Rimuovi tutti i generi
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* EntityCombobox — single-select con ricerca (autore / artista / studio) */
/* ------------------------------------------------------------------ */

interface EntityComboboxProps {
  entities: NamedEntity[];
  selectedId: string;
  placeholder: string;
  onChange: (id: string) => void;
}

function EntityCombobox({ entities, selectedId, placeholder, onChange }: EntityComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useClickOutside<HTMLDivElement>(() => setOpen(false));
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus search input quando si apre
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  // ESC chiude
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open]);

  const filtered = query.trim()
    ? entities.filter((e) => e.name.toLowerCase().includes(query.toLowerCase()))
    : entities;

  const selectedEntity = entities.find((e) => String(e.id) === selectedId);

  const handleSelect = (entity: NamedEntity) => {
    onChange(String(entity.id));
    setQuery("");
    setOpen(false);
  };

  const handleClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onChange("");
    },
    [onChange],
  );

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-sm transition-all duration-200 ${
          open
            ? "border-orange-500/60 bg-orange-500/5"
            : "border-zinc-800 bg-zinc-900 hover:border-zinc-700"
        }`}
      >
        <span className={selectedEntity ? "text-white font-medium truncate" : "text-zinc-500"}>
          {selectedEntity ? selectedEntity.name : placeholder}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {selectedEntity && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              onKeyDown={(e) => e.key === "Enter" && handleClear(e as unknown as React.MouseEvent)}
              className="text-zinc-500 hover:text-red-400 transition-colors p-0.5 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-zinc-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        </span>
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute left-0 right-0 top-full mt-2 z-50 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl shadow-black/60 overflow-hidden">
          {/* Search */}
          <div className="p-2 border-b border-zinc-800">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                placeholder="Cerca…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 focus:border-orange-500/50 text-white placeholder-zinc-600 text-xs rounded-lg pl-8 pr-3 py-2 outline-none transition-colors"
              />
            </div>
          </div>

          {/* List — scroll interno */}
          <div className="overflow-y-auto max-h-48 custom-scrollbar">
            {/* Opzione "tutti" */}
            <button
              type="button"
              onClick={() => { onChange(""); setQuery(""); setOpen(false); }}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-sm transition-colors duration-150 ${
                !selectedId ? "bg-orange-500/10 text-orange-400" : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
              }`}
            >
              <span className="italic">{placeholder}</span>
              {!selectedId && <Check className="w-3.5 h-3.5 text-orange-400" />}
            </button>

            {filtered.length === 0 ? (
              <p className="text-zinc-600 text-xs text-center py-4">Nessun risultato</p>
            ) : (
              filtered.map((entity) => {
                const isSelected = String(entity.id) === selectedId;
                return (
                  <button
                    key={entity.id}
                    type="button"
                    onClick={() => handleSelect(entity)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-sm transition-colors duration-150 ${
                      isSelected
                        ? "bg-orange-500/10 text-orange-400"
                        : "text-zinc-300 hover:bg-zinc-900 hover:text-white"
                    }`}
                  >
                    <span className="truncate">{entity.name}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ActiveFilterBadge — riepilogo compatto in cima al pannello           */
/* ------------------------------------------------------------------ */

function ActiveFilterSummary({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-orange-500/8 border border-orange-500/20 rounded-xl mb-4">
      <SlidersHorizontal className="w-3.5 h-3.5 text-orange-400 shrink-0" />
      <span className="text-xs font-semibold text-orange-300">
        {count} {count === 1 ? "filtro attivo" : "filtri attivi"}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* FilterBody — contenuto vero del pannello (shared desktop + mobile)  */
/* ------------------------------------------------------------------ */

interface FilterBodyProps {
  filters: FilterState;
  genres: NamedEntity[];
  authors: NamedEntity[];
  artists: NamedEntity[];
  studios: NamedEntity[];
  onChange: (f: FilterState) => void;
  onReset: () => void;
  activeCount: number;
}

function FilterBody({ filters, genres, authors, artists, studios, onChange, onReset, activeCount }: FilterBodyProps) {
  const set = <K extends keyof FilterState>(key: K, val: FilterState[K]) =>
    onChange({ ...filters, [key]: val });

  return (
    <div className="flex flex-col gap-5">
      {/* Riepilogo filtri attivi */}
      <ActiveFilterSummary count={activeCount} />

      {/* Titolo */}
      <div>
        <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">
          Titolo
        </label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500 pointer-events-none" />
          <input
            type="text"
            placeholder="Cerca per titolo…"
            value={filters.title}
            onChange={(e) => set("title", e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 focus:border-orange-500/60 text-white placeholder-zinc-600 text-sm rounded-xl pl-9 pr-8 py-2.5 outline-none transition-colors duration-200"
          />
          {filters.title && (
            <button
              type="button"
              onClick={() => set("title", "")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Status */}
      <div>
        <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">
          Status
        </label>
        <div className="relative">
          <select
            value={filters.status}
            onChange={(e) => set("status", e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 focus:border-orange-500/60 text-white text-sm rounded-xl px-3 py-2.5 outline-none transition-colors duration-200 appearance-none cursor-pointer"
          >
            <option value="" className="bg-zinc-900">Tutti gli status</option>
            <option value="Ongoing" className="bg-zinc-900">In corso</option>
            <option value="Completed" className="bg-zinc-900">Completato</option>
            <option value="Paused" className="bg-zinc-900">In pausa</option>
            <option value="Dropped" className="bg-zinc-900">Abbandonato</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
        </div>
      </div>

      {/* Generi — multi-select con dropdown scrollabile */}
      <div>
        <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">
          Generi
        </label>
        <GenrePicker
          genres={genres}
          selected={filters.genres}
          onChange={(g) => set("genres", g)}
        />
      </div>

      {/* Separatore */}
      <div className="border-t border-zinc-800/60" />

      {/* Autore — combobox con ricerca */}
      <div>
        <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">
          Autore
        </label>
        <EntityCombobox
          entities={authors}
          selectedId={filters.authorId}
          placeholder="Tutti gli autori"
          onChange={(id) => set("authorId", id)}
        />
      </div>

      {/* Artista — combobox con ricerca */}
      <div>
        <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">
          Artista
        </label>
        <EntityCombobox
          entities={artists}
          selectedId={filters.artistId}
          placeholder="Tutti gli artisti"
          onChange={(id) => set("artistId", id)}
        />
      </div>

      {/* Studio — combobox con ricerca */}
      <div>
        <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">
          Studio
        </label>
        <EntityCombobox
          entities={studios}
          selectedId={filters.studioId}
          placeholder="Tutti gli studi"
          onChange={(id) => set("studioId", id)}
        />
      </div>

      {/* Reset — visibile solo se ci sono filtri attivi */}
      {activeCount > 0 && (
        <>
          <div className="border-t border-zinc-800/60" />
          <button
            type="button"
            onClick={onReset}
            className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-red-400 hover:text-red-300 border border-red-500/20 hover:border-red-500/40 rounded-xl transition-all duration-200 bg-red-500/5 hover:bg-red-500/10"
          >
            <X className="w-4 h-4" />
            Reset Filtri
          </button>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* SearchFilters — componente principale                                 */
/* ------------------------------------------------------------------ */

export default function SearchFilters({
  filters,
  onChange,
  genres,
  authors,
  artists,
  studios,
}: SearchFiltersProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const resetFilters = () =>
    onChange({ title: "", genres: [], status: "", authorId: "", artistId: "", studioId: "" });

  const activeCount = [
    filters.title ? 1 : 0,
    filters.genres.length,
    filters.status ? 1 : 0,
    filters.authorId ? 1 : 0,
    filters.artistId ? 1 : 0,
    filters.studioId ? 1 : 0,
  ].reduce((a, b) => a + b, 0);

  const bodyProps: FilterBodyProps = {
    filters,
    genres,
    authors,
    artists,
    studios,
    onChange,
    onReset: resetFilters,
    activeCount,
  };

  return (
    <>
      {/* ── Mobile toggle ─────────────────────────────────────────── */}
      <div className="lg:hidden mb-4">
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="flex items-center gap-2 px-4 py-2.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl text-sm font-semibold text-zinc-300 transition-all duration-200 w-full sm:w-auto"
        >
          <Filter className="w-4 h-4" />
          Filtri
          {activeCount > 0 && (
            <span className="ml-auto sm:ml-0 bg-orange-500 text-black text-xs font-bold min-w-5 h-5 px-1.5 flex items-center justify-center rounded-full">
              {activeCount}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-zinc-500 ml-auto sm:ml-0 transition-transform duration-200 ${mobileOpen ? "rotate-180" : ""}`}
          />
        </button>

        {/* Mobile drawer — altezza limitata, scroll interno */}
        {mobileOpen && (
          <div className="mt-2 bg-zinc-950 border border-zinc-800/70 rounded-2xl overflow-hidden">
            {/* Header drawer */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-orange-500" />
                <span className="text-sm font-bold text-white">Filtri</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="text-zinc-500 hover:text-white transition-colors p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {/* Contenuto scrollabile — non sfora la viewport */}
            <div className="overflow-y-auto max-h-[60vh] custom-scrollbar p-4">
              <FilterBody {...bodyProps} />
            </div>
          </div>
        )}
      </div>

      {/* ── Desktop sidebar ───────────────────────────────────────── */}
      <div className="hidden lg:block w-64 xl:w-72 flex-shrink-0">
        {/* Sticky con altezza massima + scroll interno: non sfora la viewport */}
        <div className="sticky top-24 bg-zinc-950 border border-zinc-800/50 rounded-2xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center gap-2 px-5 py-4 border-b border-zinc-800/60">
            <SlidersHorizontal className="w-4 h-4 text-orange-500" />
            <h3 className="text-sm font-bold text-white">Filtri</h3>
            {activeCount > 0 && (
              <span className="ml-auto bg-orange-500 text-black text-xs font-bold min-w-5 h-5 px-1.5 flex items-center justify-center rounded-full">
                {activeCount}
              </span>
            )}
          </div>
          {/* Corpo scrollabile — max-height lascia spazio per header navbar + filtri header */}
          <div className="overflow-y-auto max-h-[calc(100vh-11rem)] custom-scrollbar p-5">
            <FilterBody {...bodyProps} />
          </div>
        </div>
      </div>
    </>
  );
}
