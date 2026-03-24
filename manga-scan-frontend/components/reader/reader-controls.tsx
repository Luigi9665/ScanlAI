"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X, Maximize, Minimize, ChevronRight } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface PublicChapter {
  id: number;
  chapterNumber: number;
}

interface ReaderControlsProps {
  seriesTitle: string;
  chapterNumber: number;
  seriesId: number;
  chapters: PublicChapter[];
  currentChapterId: number;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  visible: boolean;
}

export default function ReaderControls({
  seriesTitle,
  chapterNumber,
  seriesId,
  chapters,
  currentChapterId,
  isFullscreen,
  onToggleFullscreen,
  visible,
}: ReaderControlsProps) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);

  const sortedChapters = [...chapters].sort((a, b) => a.chapterNumber - b.chapterNumber);

  const handleChapterChange = (value: string) => {
    if (value) router.push(`/read/${value}`);
  };

  const handleClose = () => {
    router.push(`/series/${seriesId}`);
  };

  const baseVisibility = visible ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4 pointer-events-none";

  return (
    <aside
      className={`
        fixed z-40
        ${isFullscreen ? "top-4" : "top-24"}
        left-3 sm:left-4
        transition-all duration-300
        ${baseVisibility}
      `}
    >
      {/* wrapper: su desktop espansione anche su hover, su mobile SOLO tap */}
      <div
        className={`
          group flex items-stretch
          ${expanded ? "max-w-xs sm:max-w-sm" : "max-w-[52px]"}
          transition-all duration-300
        `}
        onMouseEnter={(e) => {
          if (window.innerWidth >= 768) setExpanded(true);
        }}
        onMouseLeave={(e) => {
          if (window.innerWidth >= 768) setExpanded(false);
        }}
      >
        {/* Pill compatta sempre visibile */}
        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          className="
            flex flex-col items-center justify-center
            w-[44px] sm:w-[48px]
            rounded-2xl sm:rounded-3xl
            bg-zinc-950/95 border border-zinc-800/70
            shadow-lg shadow-black/60
            text-xs font-semibold text-orange-400
            px-1 py-2
            transition-colors duration-200
            hover:border-orange-500/70
          "
          title={`Capitolo ${chapterNumber}`}
        >
          <span className="text-[9px] uppercase tracking-[0.16em] text-zinc-500">Cap.</span>
          <span className="text-sm leading-none mt-0.5">{chapterNumber}</span>
          <ChevronRight
            className={`
              w-3 h-3 mt-1 text-zinc-500 transition-transform duration-200
              ${expanded ? "rotate-90" : ""}
            `}
          />
        </button>

        {/* Pannello espanso */}
        <div
          className={`
            overflow-hidden
            transition-all duration-300
            ${expanded ? "w-[220px] sm:w-[260px] ml-2" : "w-0 ml-0"}
          `}
        >
          <div className="h-full rounded-2xl bg-black/90 border border-zinc-800/80 backdrop-blur-xl shadow-xl shadow-black/70 px-3 sm:px-4 py-3 flex flex-col gap-3">
            {/* titolo + chiudi */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-500 line-clamp-1">{seriesTitle}</p>
                <p className="text-sm font-bold text-white leading-tight mt-0.5">Capitolo {chapterNumber}</p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="flex items-center justify-center w-7 h-7 rounded-xl bg-zinc-950 hover:bg-zinc-900 border border-zinc-800/80 text-zinc-400 hover:text-white transition-all duration-200 flex-shrink-0"
                title="Torna alla serie"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Select shadcn */}
            {sortedChapters.length > 1 && (
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-[0.18em] text-zinc-500">Seleziona capitolo</p>
                <Select value={String(currentChapterId)} onValueChange={handleChapterChange}>
                  <SelectTrigger
                    className="
                      w-full text-xs font-medium rounded-xl
                      bg-zinc-950 border border-zinc-800
                      text-white
                      px-3 py-2
                      hover:border-orange-500/60
                      focus-visible:ring-2 focus-visible:ring-orange-500/70
                    "
                  >
                    <SelectValue placeholder="Capitolo" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-950 border-zinc-800 text-xs text-white">
                    {sortedChapters.map((ch) => (
                      <SelectItem key={ch.id} value={String(ch.id)} className="cursor-pointer focus:bg-orange-500/10 data-[state=checked]:bg-orange-500/20">
                        Capitolo {ch.chapterNumber}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Fullscreen desktop */}
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="
                hidden md:flex items-center justify-center
                w-full h-9 mt-1
                rounded-xl bg-zinc-950 hover:bg-zinc-900
                border border-zinc-800/80 hover:border-orange-500/60
                text-zinc-300 hover:text-white
                text-xs font-medium
                transition-all duration-200
              "
              title={isFullscreen ? "Esci dal fullscreen" : "Fullscreen"}
            >
              {isFullscreen ? (
                <>
                  <Minimize className="w-3.5 h-3.5 mr-1" />
                  Esci dal fullscreen
                </>
              ) : (
                <>
                  <Maximize className="w-3.5 h-3.5 mr-1" />
                  Schermo intero
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
