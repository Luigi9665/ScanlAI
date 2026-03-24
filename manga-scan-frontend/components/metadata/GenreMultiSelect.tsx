"use client";

// components/metadata/GenreMultiSelect.tsx
// Multi-select combobox for genres with tag pills display.

import { useEffect, useState } from "react";
import { axiosInstance } from "@/lib/axios";
import { useToast } from "@/components/ui/use-toast";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Check, ChevronsUpDown, Loader2, Tag, X } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface GenreItem {
  id: number;
  name: string;
}

export interface GenreMultiSelectProps {
  value: number[];
  onChange: (ids: number[]) => void;
  label?: string;
  placeholder?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function GenreMultiSelect({ value, onChange, label = "Generi", placeholder = "Seleziona generi…" }: GenreMultiSelectProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [genres, setGenres] = useState<GenreItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Fetch once
  useEffect(() => {
    if (genres.length > 0) return;

    let isMounted = true;

    const loadGenres = async () => {
      if (!isMounted) return;
      setIsLoading(true);
      try {
        const { data } = await axiosInstance.get<GenreItem[]>("Metadata/genres");
        if (isMounted) setGenres(data);
      } catch {
        if (isMounted) {
          toast({
            variant: "destructive",
            description: "Impossibile caricare i generi.",
          });
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    // chiamiamo la funzione async, non setState direttamente
    loadGenres();

    return () => {
      isMounted = false;
    };
  }, [genres.length, toast]);

  const toggle = (id: number) => {
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  };

  const removeOne = (id: number) => onChange(value.filter((v) => v !== id));
  const clearAll = () => onChange([]);

  const filteredGenres = genres.filter((g) => g.name.toLowerCase().includes(search.toLowerCase()));

  const selectedGenres = genres.filter((g) => value.includes(g.id));

  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-sm font-semibold text-foreground">{label}</label>}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full min-h-10 h-auto justify-between bg-input border-border text-left font-normal hover:bg-input/80 focus-visible:ring-orange-500/40 py-2"
          >
            <div className="flex items-center gap-2 flex-wrap min-w-0 flex-1">
              <Tag className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              {selectedGenres.length === 0 ? (
                <span className="text-muted-foreground text-sm">{placeholder}</span>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {selectedGenres.map((g) => (
                    <span
                      key={g.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/20 border border-primary/30 text-primary text-xs font-medium"
                    >
                      {g.name}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeOne(g.id);
                        }}
                        className="hover:text-foreground transition-colors"
                        title={`Rimuovi ${g.name}`}
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <ChevronsUpDown className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-2 self-start mt-1" />
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-72 p-0 bg-card border-border shadow-[0_0_40px_rgba(0,0,0,0.5)]" align="start">
          <Command>
            <CommandInput placeholder="Cerca genere…" value={search} onValueChange={setSearch} className="border-none focus:ring-0" />

            {value.length > 0 && (
              <div className="px-3 py-2 border-b border-border/60 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {value.length} selezionat{value.length === 1 ? "o" : "i"}
                </span>
                <button type="button" onClick={clearAll} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                  Deseleziona tutti
                </button>
              </div>
            )}

            <CommandList>
              {isLoading ? (
                <div className="flex items-center justify-center py-6 text-muted-foreground gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">Caricamento…</span>
                </div>
              ) : filteredGenres.length === 0 ? (
                <CommandEmpty className="py-4 text-sm text-muted-foreground text-center">Nessun genere trovato.</CommandEmpty>
              ) : (
                <CommandGroup>
                  {filteredGenres.map((genre) => {
                    const selected = value.includes(genre.id);
                    return (
                      <CommandItem key={genre.id} value={genre.name} onSelect={() => toggle(genre.id)} className="gap-2 cursor-pointer">
                        {/* Checkbox-style indicator */}
                        <div
                          className={`h-4 w-4 rounded border flex items-center justify-center flex-shrink-0 transition-all ${
                            selected ? "bg-primary border-primary" : "border-border bg-input"
                          }`}
                        >
                          {selected && <Check className="h-3 w-3 text-primary-foreground" />}
                        </div>
                        <span className={selected ? "text-foreground font-medium" : ""}>{genre.name}</span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
