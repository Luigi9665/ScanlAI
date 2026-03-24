"use client";

import { useEffect, useState } from "react";
import { axiosInstance } from "@/lib/axios";
import { GlossaryTermDto } from "@/types/models";
import { Loader2, Plus, Trash2, Search, BookMarked, AlertTriangle, X } from "lucide-react";

interface GlossaryPanelProps {
  seriesId: number;
}

// Minimal inline confirm to replace native confirm()
function DeleteConfirmPopover({ termLabel, onConfirm, onCancel }: { termLabel: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="absolute right-0 top-full mt-1.5 z-20 w-56 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl shadow-black/60 p-3 flex flex-col gap-2.5">
      <div className="flex items-start gap-2">
        <AlertTriangle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-zinc-400 leading-relaxed">
          Eliminare <span className="font-bold text-white">&quot;{termLabel}&quot;</span>? L&apos;azione è irreversibile.
        </p>
      </div>
      <div className="flex items-center gap-1.5 justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="h-7 px-2.5 text-xs font-semibold text-zinc-500 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-lg transition-all duration-150"
        >
          Annulla
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="h-7 px-2.5 text-xs font-bold text-red-400 bg-red-500/10 border border-red-500/25 hover:bg-red-500/20 hover:border-red-500/50 rounded-lg transition-all duration-150"
        >
          Elimina
        </button>
      </div>
    </div>
  );
}

function GlossaryTermRow({ term, onDelete }: { term: GlossaryTermDto; onDelete: (id: number) => void }) {
  const [showConfirm, setShowConfirm] = useState(false);

  return (
    <div className="relative flex items-start justify-between gap-2 bg-zinc-900/60 border border-zinc-800/60 hover:border-zinc-700/60 rounded-xl px-3 py-2 transition-colors duration-150 group">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-white truncate">{term.englishTerm}</p>
        <p className="text-xs text-orange-400 truncate mt-0.5">{term.italianTranslation}</p>
      </div>
      <button
        type="button"
        onClick={() => setShowConfirm(true)}
        title={`Elimina "${term.englishTerm}"`}
        aria-label={`Elimina il termine ${term.englishTerm}`}
        className="w-7 h-7 flex items-center justify-center rounded-lg text-zinc-600 hover:text-red-400 hover:bg-red-500/10 transition-all duration-150 flex-shrink-0 opacity-0 group-hover:opacity-100 focus:opacity-100"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>

      {showConfirm && (
        <DeleteConfirmPopover
          termLabel={term.englishTerm}
          onConfirm={() => {
            setShowConfirm(false);
            onDelete(term.id);
          }}
          onCancel={() => setShowConfirm(false)}
        />
      )}
    </div>
  );
}

export function GlossaryPanel({ seriesId }: GlossaryPanelProps) {
  const [terms, setTerms] = useState<GlossaryTermDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [english, setEnglish] = useState("");
  const [italian, setItalian] = useState("");
  const [filter, setFilter] = useState("");
  const [addError, setAddError] = useState<string | null>(null);

  const loadGlossary = async () => {
    try {
      setIsLoading(true);
      const res = await axiosInstance.get<GlossaryTermDto[]>(`/Glossary/series/${seriesId}`);
      setTerms(res.data);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (seriesId) loadGlossary();
  }, [seriesId]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!english.trim() || !italian.trim()) return;
    setAddError(null);
    try {
      setIsSaving(true);
      const res = await axiosInstance.post<GlossaryTermDto>("/Glossary", {
        englishTerm: english.trim(),
        italianTranslation: italian.trim(),
        seriesId,
      });
      setTerms((prev) => [...prev, res.data].sort((a, b) => a.englishTerm.localeCompare(b.englishTerm)));
      setEnglish("");
      setItalian("");
    } catch (err) {
      console.error(err);
      setAddError("Errore durante il salvataggio. Riprova.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await axiosInstance.delete(`/Glossary/${id}`);
      setTerms((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = terms.filter((t) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return t.englishTerm.toLowerCase().includes(q) || t.italianTranslation.toLowerCase().includes(q);
  });

  return (
    <div className="flex flex-col gap-4 bg-zinc-950 border border-zinc-800/60 rounded-2xl p-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-1 h-5 bg-orange-500 rounded-full flex-shrink-0" />
          <div className="flex items-center gap-1.5">
            <BookMarked className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" />
            <span className="text-xs font-bold text-white">Glossario serie</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {terms.length > 0 && (
            <span className="text-xs font-semibold text-zinc-600 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-lg tabular-nums">{terms.length}</span>
          )}
          {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-600" />}
        </div>
      </div>

      {/* Add form */}
      <form onSubmit={handleAdd} className="flex flex-col gap-2 bg-black/40 border border-zinc-800/60 rounded-xl p-3">
        <input
          type="text"
          placeholder="Termine inglese (es. the cradle)"
          value={english}
          onChange={(e) => setEnglish(e.target.value)}
          className="w-full h-8 text-xs bg-zinc-900 border border-zinc-800 focus:border-orange-500/60 text-white placeholder-zinc-600 rounded-lg px-2.5 outline-none transition-colors duration-200"
          autoComplete="off"
          spellCheck={false}
        />
        <input
          type="text"
          placeholder="Traduzione italiana (es. la Culla)"
          value={italian}
          onChange={(e) => setItalian(e.target.value)}
          className="w-full h-8 text-xs bg-zinc-900 border border-zinc-800 focus:border-orange-500/60 text-white placeholder-zinc-600 rounded-lg px-2.5 outline-none transition-colors duration-200"
          autoComplete="off"
          spellCheck={false}
        />

        {addError && (
          <p className="text-[11px] text-red-400 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 flex-shrink-0" />
            {addError}
          </p>
        )}

        <button
          type="submit"
          disabled={isSaving || !english.trim() || !italian.trim()}
          className="w-full h-8 flex items-center justify-center gap-1.5 text-xs font-bold bg-orange-500 hover:bg-orange-400 text-black rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
        >
          {isSaving ? <Loader2 className="h-3 w-3 animate-spin flex-shrink-0" /> : <Plus className="h-3 w-3 flex-shrink-0" />}
          Aggiungi al glossario
        </button>
      </form>

      {/* Search filter */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-zinc-600 pointer-events-none" />
        <input
          type="text"
          placeholder="Cerca nel glossario…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="w-full h-8 text-xs bg-zinc-900 border border-zinc-800 focus:border-orange-500/60 text-white placeholder-zinc-600 rounded-lg pl-7 pr-7 outline-none transition-colors duration-200"
        />
        {filter && (
          <button
            type="button"
            onClick={() => setFilter("")}
            aria-label="Cancella ricerca"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-white transition-colors"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Terms list */}
      <div
        className="flex flex-col gap-1.5 overflow-y-auto"
        style={{
          maxHeight: "224px",
          scrollbarWidth: "thin",
          scrollbarColor: "#3f3f46 transparent",
        }}
      >
        {isLoading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-zinc-700" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
            <BookMarked className="w-6 h-6 text-zinc-800" />
            <p className="text-[11px] text-zinc-600">{filter ? "Nessun termine trovato." : "Nessun termine in glossario per questa serie."}</p>
          </div>
        ) : (
          filtered.map((t) => <GlossaryTermRow key={t.id} term={t} onDelete={handleDelete} />)
        )}
      </div>

      {/* Filter result count */}
      {filter && filtered.length > 0 && (
        <p className="text-[10px] text-zinc-600 text-center -mt-1">
          {filtered.length} risultat{filtered.length === 1 ? "o" : "i"} su {terms.length}
        </p>
      )}
    </div>
  );
}
