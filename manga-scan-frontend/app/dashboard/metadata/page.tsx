"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { axiosInstance } from "@/lib/axios";
import { useToast } from "@/components/ui/use-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tag, User, Brush, Building2, Plus, Pencil, Trash2, Check, X, Loader2, Search, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

// ─── Types ────────────────────────────────────────────────────────────────────

interface MetadataItem {
  id: number;
  name: string;
}

type Resource = "genres" | "authors" | "artists" | "studios";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function extractErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === "object" && error !== null && "response" in error) {
    const err = error as { response?: { data?: { message?: string } } };
    return err.response?.data?.message ?? fallback;
  }
  return fallback;
}

const hasSoftDelete = (resource: Resource): boolean => resource !== "genres";

// ─── MetadataSection ──────────────────────────────────────────────────────────

interface MetadataSectionProps {
  title: string;
  subtitle: string;
  resource: Resource;
}

function MetadataSection({ title, subtitle, resource }: MetadataSectionProps) {
  const { toast } = useToast();

  const [items, setItems] = useState<MetadataItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Add form
  const [addValue, setAddValue] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  // Inline edit
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");
  const [isSavingId, setIsSavingId] = useState<number | null>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<MetadataItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ── Fetch ─────────────────────────────────────────────────────────────────

  const fetchItems = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data } = await axiosInstance.get<MetadataItem[]>(`Metadata/${resource}`);
      setItems(data);
    } catch (err) {
      toast({
        variant: "destructive",
        description: extractErrorMessage(err, `Impossibile caricare ${resource}.`),
      });
    } finally {
      setIsLoading(false);
    }
  }, [resource, toast]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  // Focus edit input when entering edit mode
  useEffect(() => {
    if (editingId !== null) {
      setTimeout(() => editInputRef.current?.focus(), 50);
    }
  }, [editingId]);

  // ── Add ───────────────────────────────────────────────────────────────────

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = addValue.trim();
    if (!name) return;
    setIsAdding(true);
    try {
      const { data } = await axiosInstance.post<MetadataItem>(`Metadata/${resource}`, { name });
      setItems((prev) => [...prev, data]);
      setAddValue("");
      toast({ description: `"${data.name}" aggiunto con successo.` });
    } catch (err) {
      toast({
        variant: "destructive",
        description: extractErrorMessage(err, "Errore durante la creazione."),
      });
    } finally {
      setIsAdding(false);
    }
  };

  // ── Edit ──────────────────────────────────────────────────────────────────

  const startEdit = (item: MetadataItem) => {
    setEditingId(item.id);
    setEditValue(item.name);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValue("");
  };

  const saveEdit = async (id: number) => {
    const name = editValue.trim();
    if (!name) return;
    setIsSavingId(id);
    try {
      const { data } = await axiosInstance.patch<MetadataItem>(`Metadata/${resource}/${id}`, { name });
      setItems((prev) => prev.map((item) => (item.id === id ? data : item)));
      setEditingId(null);
      toast({ description: `Rinominato in "${data.name}".` });
    } catch (err) {
      toast({
        variant: "destructive",
        description: extractErrorMessage(err, "Errore durante la modifica."),
      });
    } finally {
      setIsSavingId(null);
    }
  };

  // ── Delete ────────────────────────────────────────────────────────────────

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await axiosInstance.delete(`Metadata/${resource}/${deleteTarget.id}`);
      setItems((prev) => prev.filter((i) => i.id !== deleteTarget.id));
      toast({ description: `"${deleteTarget.name}" eliminato.` });
      setDeleteTarget(null);
    } catch (err) {
      toast({
        variant: "destructive",
        description: extractErrorMessage(err, "Errore durante l'eliminazione."),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // ── Derived ───────────────────────────────────────────────────────────────

  const filtered = items.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()));

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-black tracking-tight">{title}</h2>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder={`Cerca ${title.toLowerCase()}…`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-input border-border h-9"
          />
        </div>
      </div>

      {/* Add form */}
      <form onSubmit={handleAdd} className="flex gap-2 bg-card border border-border rounded-xl p-3">
        <Input
          placeholder={`Nuovo nome…`}
          value={addValue}
          onChange={(e) => setAddValue(e.target.value)}
          className="bg-input border-border h-9 flex-1"
          disabled={isAdding}
        />
        <Button
          type="submit"
          disabled={isAdding || !addValue.trim()}
          className="gap-1.5 h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
        >
          {isAdding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          <span className="hidden sm:inline">Aggiungi</span>
        </Button>
      </form>

      {/* List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-sm">Caricamento…</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">
          {search ? `Nessun risultato per "${search}".` : `Nessun elemento. Aggiungine uno sopra.`}
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden sm:block rounded-xl border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-black/30">
                  <th className="text-left px-5 py-3 text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground w-12">ID</th>
                  <th className="text-left px-5 py-3 text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Nome</th>
                  <th className="px-5 py-3 text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground text-right">Azioni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.03] transition-colors group">
                    <td className="px-5 py-3 text-muted-foreground font-mono text-xs">{item.id}</td>
                    <td className="px-5 py-3 font-medium">
                      {editingId === item.id ? (
                        <div className="flex items-center gap-2">
                          <Input
                            ref={editInputRef}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") saveEdit(item.id);
                              if (e.key === "Escape") cancelEdit();
                            }}
                            className="h-8 bg-input border-border text-sm focus-visible:ring-orange-500/40 w-56"
                            disabled={isSavingId === item.id}
                          />
                          <button
                            type="button"
                            onClick={() => saveEdit(item.id)}
                            disabled={isSavingId === item.id}
                            className="h-8 w-8 flex items-center justify-center rounded-lg bg-primary/20 hover:bg-primary/40 text-primary border border-primary/40 transition-colors disabled:opacity-50"
                            title="Salva"
                          >
                            {isSavingId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            className="h-8 w-8 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 border border-border text-muted-foreground transition-colors"
                            title="Annulla"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="group-hover:text-foreground transition-colors">{item.name}</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="h-8 px-3 flex items-center gap-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-border text-muted-foreground hover:text-foreground text-xs font-medium transition-all"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Modifica
                        </button>
                        {hasSoftDelete(resource) && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="h-8 px-3 flex items-center gap-1.5 rounded-lg bg-red-950/40 hover:bg-red-950/70 border border-red-900/50 hover:border-red-700/60 text-red-400 hover:text-red-300 text-xs font-medium transition-all"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Elimina
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="flex flex-col gap-2 sm:hidden">
            {filtered.map((item) => (
              <div key={item.id} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
                <span className="text-muted-foreground font-mono text-xs w-8 flex-shrink-0">#{item.id}</span>

                {editingId === item.id ? (
                  <div className="flex-1 flex items-center gap-2">
                    <Input
                      ref={editInputRef}
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveEdit(item.id);
                        if (e.key === "Escape") cancelEdit();
                      }}
                      className="h-8 bg-input border-border text-sm focus-visible:ring-orange-500/40 flex-1"
                      disabled={isSavingId === item.id}
                    />
                    <button
                      type="button"
                      onClick={() => saveEdit(item.id)}
                      className="h-8 w-8 flex items-center justify-center rounded-lg bg-primary/20 text-primary border border-primary/40"
                    >
                      {isSavingId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="h-8 w-8 flex items-center justify-center rounded-lg bg-white/5 border border-border text-muted-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="flex-1 font-medium text-sm">{item.name}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="h-8 w-8 flex items-center justify-center rounded-lg bg-white/5 border border-border text-muted-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {hasSoftDelete(resource) && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="h-8 w-8 flex items-center justify-center rounded-lg bg-red-950/40 border border-red-900/50 text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Results count */}
      {!isLoading && items.length > 0 && (
        <p className="text-xs text-muted-foreground text-right">
          {filtered.length} di {items.length} elementi
        </p>
      )}

      {/* Delete confirm dialog */}
      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="bg-card border-border shadow-2xl max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-foreground">Conferma eliminazione</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Stai per eliminare <span className="font-semibold text-foreground">&quot;{deleteTarget?.name}&quot;</span>. Questa azione non è reversibile.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={isDeleting} className="border-border">
              Annulla
            </Button>
            <Button onClick={confirmDelete} disabled={isDeleting} className="bg-red-600 hover:bg-red-500 text-white gap-2">
              {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Elimina
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const TABS = [
  {
    value: "genres",
    label: "Generi",
    icon: Tag,
    title: "Generi",
    subtitle: "Gestisci tutti i generi disponibili per le serie.",
    resource: "genres" as Resource,
  },
  {
    value: "authors",
    label: "Autori",
    icon: User,
    title: "Autori",
    subtitle: "Gestisci gli autori. Supporta soft‑delete.",
    resource: "authors" as Resource,
  },
  {
    value: "artists",
    label: "Artisti",
    icon: Brush,
    title: "Artisti",
    subtitle: "Gestisci gli artisti associati alle serie.",
    resource: "artists" as Resource,
  },
  {
    value: "studios",
    label: "Studios",
    icon: Building2,
    title: "Studios",
    subtitle: "Gestisci gli studi di produzione.",
    resource: "studios" as Resource,
  },
] as const;

export default function MetadataPage() {
  const router = useRouter();

  return (
    <div className="py-16 text-foreground">
      <div className="h-1 w-full bg-gradient-to-r from-transparent via-primary to-transparent" />

      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-10 space-y-8">
        {/* Header */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
          >
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </button>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Gestione</p>
          <h1 className="text-4xl font-black tracking-tight">Metadati</h1>
          <p className="text-base text-muted-foreground">Gestisci generi, autori, artisti e studios disponibili nel catalogo.</p>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="genres">
          <TabsList className="flex flex-wrap gap-1 h-auto p-1.5 bg-card border border-border rounded-xl w-fit">
            {TABS.map(({ value, label, icon: Icon }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all"
              >
                <Icon className="h-4 w-4" />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>

          {TABS.map(({ value, title, subtitle, resource }) => (
            <TabsContent key={value} value={value} className="mt-6 bg-card border border-border rounded-2xl p-6 shadow-[0_0_40px_rgba(0,0,0,0.4)]">
              <MetadataSection title={title} subtitle={subtitle} resource={resource} />
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  );
}
