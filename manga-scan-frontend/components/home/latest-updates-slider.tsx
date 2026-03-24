"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { motion } from "framer-motion";
import { axiosInstance } from "@/lib/axios";
import { toImageUrl } from "@/lib/image";

interface LatestChapter {
  id: number;
  chapterNumber: number;
  createdAt: string;
}

interface LatestUpdateItem {
  id: number;
  title: string;
  coverImagePath: string;
  latestChapters: LatestChapter[];
}

interface LatestUpdatesResponse {
  items: LatestUpdateItem[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

function formatTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (days > 0) return `${days}g fa`;
  if (hours > 0) return `${hours}h fa`;
  if (minutes > 0) return `${minutes}m fa`;
  return "ora";
}

function SkeletonCard() {
  return (
    <div className="snap-start flex-shrink-0 w-36 sm:w-44 md:w-48">
      <div className="animate-pulse">
        <div className="bg-zinc-800 rounded-xl aspect-[3/4] mb-2.5" />
        <div className="bg-zinc-800 rounded h-3 w-3/4 mb-1.5" />
        <div className="bg-zinc-800 rounded h-3 w-1/2" />
      </div>
    </div>
  );
}

export default function LatestUpdatesSlider() {
  const [items, setItems] = useState<LatestUpdateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const router = useRouter();

  const fetchLatest = useCallback(async () => {
    try {
      const { data } = await axiosInstance.get<LatestUpdatesResponse>("/PublicReader/latest-updates", { params: { Page: 1, PageSize: 20 } });
      setItems(data.items);
    } catch (e) {
      console.error("Failed to fetch latest updates", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLatest();
  }, [fetchLatest]);

  const updateScrollButtons = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 10);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  }, []);

  const scroll = (dir: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "left" ? -320 : 320, behavior: "smooth" });
  };

  return (
    <section id="latest-chapters" className="relative py-14">
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.55, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="flex items-center justify-between mb-8"
        >
          <div className="flex items-center gap-3">
            <div className="w-1 h-8 bg-orange-500 rounded-full" />
            <div>
              <h2 className="text-2xl font-black text-white tracking-tight">Ultimi Aggiornamenti</h2>
              <p className="text-zinc-500 text-sm mt-0.5">Le release più recenti</p>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-orange-300">
              <span className="h-2 w-2 rounded-full bg-orange-400 animate-pulse" />
              <span className="px-2 py-1 rounded-full bg-black/40 border border-orange-500/40">in tempo reale</span>
            </div>
          </div>

          {/* Scroll arrows (desktop) */}
          <div className="hidden sm:flex items-center gap-2">
            <button
              onClick={() => scroll("left")}
              disabled={!canScrollLeft}
              className="w-9 h-9 flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => scroll("right")}
              disabled={!canScrollRight}
              className="w-9 h-9 flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>

        {/* Slider track */}
        <div
          ref={scrollRef}
          onScroll={updateScrollButtons}
          className="flex gap-4 overflow-x-auto snap-x snap-mandatory scrollbar-hide pb-2 -mx-1 px-1"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {loading
            ? Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)
            : items.map((item) => {
                const latestChapter = item.latestChapters?.[0];
                if (!latestChapter) return null;
                return (
                  <div
                    key={item.id}
                    onClick={() => router.push(`/read/${latestChapter.id}`)}
                    className="snap-start flex-shrink-0 w-36 sm:w-44 md:w-48 cursor-pointer group"
                  >
                    <div className="relative overflow-hidden rounded-xl border border-zinc-800/50 group-hover:border-orange-500/30 transition-all duration-300 mb-2.5 aspect-[3/4]">
                      <img
                        src={toImageUrl(item.coverImagePath)}
                        alt={item.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                      {/* Overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                      {/* Chapter badge */}
                      <div className="absolute top-2 left-2">
                        <span className="text-xs font-bold bg-orange-500 text-black px-2 py-0.5 rounded-md shadow-lg">Cap. {latestChapter.chapterNumber}</span>
                      </div>

                      {/* All chapters on hover */}
                      {item.latestChapters.length > 1 && (
                        <div className="absolute bottom-2 left-2 right-2 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                          {item.latestChapters.slice(1, 3).map((ch) => (
                            <button
                              key={ch.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                router.push(`/read/${ch.id}`);
                              }}
                              className="text-xs bg-black/70 text-zinc-300 hover:text-orange-400 px-2 py-1 rounded-md text-left transition-colors border border-white/10 backdrop-blur-sm"
                            >
                              Cap. {ch.chapterNumber}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <h3 className="text-white text-xs sm:text-sm font-semibold leading-tight truncate group-hover:text-orange-400 transition-colors duration-200 mb-1">
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-1 text-zinc-500 text-xs">
                      <Clock className="w-3 h-3 flex-shrink-0" />
                      <span>{formatTimeAgo(latestChapter.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
        </div>
      </div>
    </section>
  );
}
