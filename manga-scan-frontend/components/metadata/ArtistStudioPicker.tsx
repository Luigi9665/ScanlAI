"use client";

// components/metadata/ArtistPicker.tsx + StudioPicker.tsx
// Both are thin wrappers around MetadataPicker — a generic combobox factory.

import { useEffect, useRef, useState } from "react";
import { axiosInstance } from "@/lib/axios";
import { useToast } from "@/components/ui/use-toast";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Check, ChevronsUpDown, Loader2, Plus, Brush, Building2, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

// ─── Shared types ─────────────────────────────────────────────────────────────

interface MetadataItem {
  id: number;
  name: string;
}

interface MetadataPickerProps {
  value: number | null;
  onChange: (id: number | null) => void;
  label?: string;
  placeholder?: string;
  endpoint: string;
  icon: LucideIcon;
  createLabel?: string;
}

// ─── Generic picker ───────────────────────────────────────────────────────────

function MetadataPicker({ value, onChange, label, placeholder = "Seleziona…", endpoint, icon: Icon, createLabel = "Nuovo elemento" }: MetadataPickerProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<MetadataItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [createValue, setCreateValue] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const createInputRef = useRef<HTMLInputElement>(null);

  const selectedItem = items.find((i) => i.id === value) ?? null;

  useEffect(() => {
    if (!open || items.length > 0) return;
    setIsLoading(true);
    axiosInstance
      .get<MetadataItem[]>(endpoint)
      .then(({ data }) => setItems(data))
      .catch(() => toast({ variant: "destructive", description: "Impossibile caricare i dati." }))
      .finally(() => setIsLoading(false));
  }, [open, endpoint]);

  useEffect(() => {
    if (showCreate) setTimeout(() => createInputRef.current?.focus(), 50);
  }, [showCreate]);

  const handleCreate = async () => {
    const name = createValue.trim();
    if (!name) return;
    setIsCreating(true);
    try {
      const { data } = await axiosInstance.post<MetadataItem>(endpoint, { name });
      setItems((prev) => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
      onChange(data.id);
      setCreateValue("");
      setShowCreate(false);
      setOpen(false);
      toast({ description: `"${data.name}" creato e selezionato.` });
    } catch (err: unknown) {
      const msg =
        typeof err === "object" && err !== null && "response" in err
          ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message ?? "Errore durante la creazione.")
          : "Errore durante la creazione.";
      toast({ variant: "destructive", description: msg });
    } finally {
      setIsCreating(false);
    }
  };

  const filteredItems = items.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-sm font-semibold text-foreground">{label}</label>}
      <div className="flex items-center gap-2">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className="flex-1 justify-between h-10 bg-input border-border text-left font-normal hover:bg-input/80 focus-visible:ring-orange-500/40"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Icon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="truncate text-sm">{selectedItem ? selectedItem.name : <span className="text-muted-foreground">{placeholder}</span>}</span>
              </div>
              <ChevronsUpDown className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-2" />
            </Button>
          </PopoverTrigger>

          <PopoverContent className="w-72 p-0 bg-card border-border shadow-[0_0_40px_rgba(0,0,0,0.5)]" align="start">
            <Command>
              <CommandInput placeholder="Cerca…" value={search} onValueChange={setSearch} className="border-none focus:ring-0" />
              <CommandList>
                {isLoading ? (
                  <div className="flex items-center justify-center py-6 text-muted-foreground gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm">Caricamento…</span>
                  </div>
                ) : filteredItems.length === 0 && !showCreate ? (
                  <CommandEmpty className="py-4 text-sm text-muted-foreground text-center">Nessun risultato.</CommandEmpty>
                ) : (
                  <CommandGroup>
                    {filteredItems.map((item) => (
                      <CommandItem
                        key={item.id}
                        value={item.name}
                        onSelect={() => {
                          onChange(item.id === value ? null : item.id);
                          setSearch("");
                          setOpen(false);
                        }}
                        className="gap-2 cursor-pointer"
                      >
                        <Check className={`h-4 w-4 text-primary flex-shrink-0 ${value === item.id ? "opacity-100" : "opacity-0"}`} />
                        {item.name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}

                {!isLoading && (
                  <>
                    <CommandSeparator />
                    <CommandGroup>
                      {!showCreate ? (
                        <CommandItem
                          onSelect={() => {
                            setCreateValue(search);
                            setShowCreate(true);
                          }}
                          className="gap-2 text-primary cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                          {search ? `Aggiungi "${search}"` : createLabel}
                        </CommandItem>
                      ) : (
                        <div className="px-2 py-2 flex flex-col gap-2">
                          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{createLabel}</span>
                          <div className="flex gap-2">
                            <Input
                              ref={createInputRef}
                              value={createValue}
                              onChange={(e) => setCreateValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleCreate();
                                if (e.key === "Escape") setShowCreate(false);
                              }}
                              placeholder="Nome…"
                              className="h-8 bg-input border-border text-sm focus-visible:ring-orange-500/40 flex-1"
                              disabled={isCreating}
                            />
                            <button
                              type="button"
                              onClick={handleCreate}
                              disabled={isCreating || !createValue.trim()}
                              className="h-8 w-8 flex items-center justify-center rounded-lg bg-primary/20 hover:bg-primary/40 text-primary border border-primary/40 transition-colors disabled:opacity-50"
                            >
                              {isCreating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowCreate(false)}
                              className="h-8 w-8 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 border border-border text-muted-foreground"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </CommandGroup>
                  </>
                )}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>

        {value !== null && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="h-10 w-10 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 border border-border text-muted-foreground hover:text-foreground transition-colors"
            title="Deseleziona"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── ArtistPicker ─────────────────────────────────────────────────────────────

export interface ArtistPickerProps {
  value: number | null;
  onChange: (id: number | null) => void;
  label?: string;
  placeholder?: string;
}

export function ArtistPicker({ value, onChange, label = "Artista", placeholder = "Seleziona artista…" }: ArtistPickerProps) {
  return (
    <MetadataPicker
      value={value}
      onChange={onChange}
      label={label}
      placeholder={placeholder}
      endpoint="Metadata/artists"
      icon={Brush}
      createLabel="Nuovo artista"
    />
  );
}

// ─── StudioPicker ─────────────────────────────────────────────────────────────

export interface StudioPickerProps {
  value: number | null;
  onChange: (id: number | null) => void;
  label?: string;
  placeholder?: string;
}

export function StudioPicker({ value, onChange, label = "Studio", placeholder = "Seleziona studio…" }: StudioPickerProps) {
  return (
    <MetadataPicker
      value={value}
      onChange={onChange}
      label={label}
      placeholder={placeholder}
      endpoint="Metadata/studios"
      icon={Building2}
      createLabel="Nuovo studio"
    />
  );
}
