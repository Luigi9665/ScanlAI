"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Loader2, BookOpen } from "lucide-react";
import { axiosInstance } from "@/lib/axios";
import ReaderControls from "@/components/reader/reader-controls";
import AutoScrollControls from "@/components/reader/autoscroll-controls";
import { useAutoScroll } from "@/components/reader/use-auto-scroll";
import { toImageUrl } from "@/lib/image";
import { useFullscreen } from "@/context/fullscreen-context";

interface ChapterReadResponse {
  chapterId: number;
  chapterNumber: number;
  seriesTitle: string;
  seriesId: number;
  pages: string[];
}

interface PublicChapterRef {
  id: number;
  chapterNumber: number;
  createdAt: string;
}

interface PublicSeriesDetail {
  id: number;
  title: string;
  chapters: PublicChapterRef[];
}

/** Detect touch-capable device at runtime */
function isTouchDevice() {
  if (typeof window === "undefined") return false;
  return "ontouchstart" in window || navigator.maxTouchPoints > 0;
}

export default function ReadPage() {
  const params = useParams();
  const router = useRouter();
  const chapterId = params.chapterId as string;

  // Use global fullscreen context so Navbar can react too
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const [chapterData, setChapterData] = useState<ChapterReadResponse | null>(null);
  const [seriesData, setSeriesData] = useState<PublicSeriesDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Header auto-hide (cursor idle)
  const [headerVisible, setHeaderVisible] = useState(true);
  const headerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-scroll state
  const [scrollSpeed, setScrollSpeed] = useState(3);
  const [scrollPlaying, setScrollPlaying] = useState(false);

  // Auto-scroll runs always (hook decides whether to scroll based on isPlaying flag)
  useAutoScroll(scrollSpeed, scrollPlaying);

  /* ---- detect mobile ---- */
  useEffect(() => {
    setIsMobile(isTouchDevice());
  }, []);

  /* ---- header idle-hide (cursor/touch) ---- */
  const resetHeaderTimer = useCallback(() => {
    setHeaderVisible(true);
    if (headerTimerRef.current) clearTimeout(headerTimerRef.current);
    headerTimerRef.current = setTimeout(() => setHeaderVisible(false), 2000);
  }, []);

  useEffect(() => {
    window.addEventListener("mousemove", resetHeaderTimer);
    window.addEventListener("touchstart", resetHeaderTimer, { passive: true });
    resetHeaderTimer();
    return () => {
      window.removeEventListener("mousemove", resetHeaderTimer);
      window.removeEventListener("touchstart", resetHeaderTimer);
      if (headerTimerRef.current) clearTimeout(headerTimerRef.current);
    };
  }, [resetHeaderTimer]);

  /* ---- stop autoscroll when exiting fullscreen (desktop) ---- */
  useEffect(() => {
    if (!isFullscreen) setScrollPlaying(false);
  }, [isFullscreen]);

  /* ---- load chapter ---- */
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(false);
      try {
        const { data: chapter } = await axiosInstance.get<ChapterReadResponse>(`PublicReader/chapter/${chapterId}/read`);
        setChapterData(chapter);

        const seriesId = (chapter as ChapterReadResponse & { seriesId?: number }).seriesId;
        if (seriesId) {
          const { data: series } = await axiosInstance.get<PublicSeriesDetail>(`PublicReader/series/${seriesId}`);
          setSeriesData(series);
        }
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    load();
    window.scrollTo(0, 0);
  }, [chapterId]);

  /* ---- chapter navigation ---- */
  const navigateChapter = useCallback(
    (direction: "prev" | "next") => {
      if (!seriesData) return;
      const sorted = [...seriesData.chapters].sort((a, b) => a.chapterNumber - b.chapterNumber);
      const currentIndex = sorted.findIndex((ch) => ch.id === Number(chapterId));
      if (currentIndex === -1) return;
      const targetIndex = direction === "prev" ? currentIndex - 1 : currentIndex + 1;
      if (targetIndex >= 0 && targetIndex < sorted.length) {
        router.push(`/read/${sorted[targetIndex].id}`);
      }
    },
    [seriesData, chapterId, router],
  );

  const sortedChapters = seriesData ? [...seriesData.chapters].sort((a, b) => a.chapterNumber - b.chapterNumber) : [];
  const currentIndex = sortedChapters.findIndex((ch) => ch.id === Number(chapterId));
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < sortedChapters.length - 1;

  /* ---- loading / error states ---- */
  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-orange-500 animate-spin mx-auto mb-3" aria-hidden="true" />
          <p className="text-zinc-500 text-sm">Caricamento capitolo...</p>
        </div>
      </div>
    );
  }

  if (error || !chapterData) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4">
        <BookOpen className="w-12 h-12 text-zinc-700" aria-hidden="true" />
        <p className="text-zinc-400">Capitolo non trovato o non disponibile</p>
        <button onClick={() => router.back()} className="text-orange-500 text-sm hover:text-orange-400 transition-colors">
          Torna indietro
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-black overflow-x-hidden" style={{ cursor: headerVisible ? "default" : "none" }}>
      {/*
        ReaderControls sits BELOW the Navbar in the stacking order.
        z-index: 40 keeps it beneath Navbar (z-50) but above page content.
        top-16 = 64px = Navbar height, so it never overlaps.
        In fullscreen the Navbar unmounts (via context), so top-0 is correct then.
      */}
      <ReaderControls
        seriesTitle={chapterData.seriesTitle}
        chapterNumber={chapterData.chapterNumber}
        seriesId={(chapterData as ChapterReadResponse & { seriesId?: number }).seriesId ?? 0}
        chapters={sortedChapters.map((c) => ({
          id: c.id,
          chapterNumber: c.chapterNumber,
        }))}
        currentChapterId={Number(chapterId)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        visible={headerVisible}
      />

      {/*
        pt-28 = 16 (navbar) + 16 (reader controls bar ~h-12) + 4 gap,
        adjusted via Tailwind to pt-28 (112px).
        In fullscreen the Navbar is gone so pt-14 is sufficient, but
        ReaderControls handles its own top offset internally.
      */}
      <div className={`flex flex-col items-center w-full pb-4 ${isFullscreen ? "pt-14" : "pt-28"}`}>
        {chapterData.pages.length === 0 ? (
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-zinc-600">
            <BookOpen className="w-12 h-12 mb-3" aria-hidden="true" />
            <p>Nessuna pagina disponibile</p>
          </div>
        ) : (
          chapterData.pages.map((pagePath, idx) => (
            <div key={idx} className="w-full flex justify-center">
              <img
                src={toImageUrl(pagePath)}
                alt={`Pagina ${idx + 1} – ${chapterData.seriesTitle} capitolo ${chapterData.chapterNumber}`}
                loading={idx < 3 ? "eager" : "lazy"}
                width={800}
                className="max-w-[800px] w-full block select-none"
                style={{ imageRendering: "auto" }}
              />
            </div>
          ))
        )}

        {/* Chapter navigation */}
        <div className="w-full max-w-[800px] mt-8 mb-6 flex items-center justify-between gap-4">
          <button
            onClick={() => navigateChapter("prev")}
            disabled={!hasPrev}
            aria-label="Capitolo precedente"
            className="flex items-center gap-2 px-4 sm:px-5 py-2.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-white text-sm font-semibold rounded-xl disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" aria-hidden="true" />
            <span className="hidden xs:inline">Capitolo</span> Precedente
          </button>

          <span className="text-zinc-600 text-xs font-medium" aria-live="polite">
            Cap. {chapterData.chapterNumber}
          </span>

          <button
            onClick={() => navigateChapter("next")}
            disabled={!hasNext}
            aria-label="Capitolo successivo"
            className="flex items-center gap-2 px-4 sm:px-5 py-2.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-white text-sm font-semibold rounded-xl disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <span className="hidden xs:inline">Capitolo</span> Successivo
            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/*
        Auto-scroll controls:
        - Desktop: only in fullscreen (original behaviour)
        - Mobile: always available as FAB (no fullscreen required)
      */}
      {(isFullscreen || isMobile) && (
        <AutoScrollControls
          speed={scrollSpeed}
          isPlaying={scrollPlaying}
          onSpeedChange={setScrollSpeed}
          onTogglePlay={() => setScrollPlaying((p) => !p)}
          isMobile={isMobile}
        />
      )}
    </div>
  );
}
