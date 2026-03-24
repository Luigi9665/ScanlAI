"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Clock, ChevronLeft, ChevronRight, BookOpen } from "lucide-react";
import { motion } from "framer-motion";
import { axiosInstance } from "@/lib/axios";
import { toImageUrl } from "@/lib/image";

const gridContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.035, delayChildren: 0.05 } },
};

const gridItem = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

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

const PAGE_SIZE = 18;

function SkeletonCard() {
  return (
    <div className="animate-pulse">
      <div className="bg-zinc-800 rounded-xl aspect-[3/4] mb-2.5" />
      <div className="bg-zinc-800 rounded h-3.5 w-4/5 mb-2" />
      <div className="bg-zinc-800 rounded h-3 w-2/3" />
    </div>
  );
}

export default function ChaptersGrid() {
  const [items, setItems] = useState<LatestUpdateItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchPage = useCallback(async (p: number) => {
    setLoading(true);
    try {
      const { data } = await axiosInstance.get<LatestUpdatesResponse>("/PublicReader/latest-updates", { params: { Page: p, PageSize: PAGE_SIZE } });
      setItems(data.items);
      setTotalPages(data.totalPages);
    } catch (e) {
      console.error("Failed to fetch chapters grid", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPage(page);
  }, [fetchPage, page]);

  const goToPage = (p: number) => {
    if (p < 1 || p > totalPages) return;
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const getPageNumbers = () => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    pages.push(1);
    if (page > 3) pages.push("...");
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
      pages.push(i);
    }
    if (page < totalPages - 2) pages.push("...");
    pages.push(totalPages);
    return pages;
  };

  return (
    <section className="relative py-14">
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.55, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="flex items-center gap-3 mb-8 relative z-10"
        >
          <div className="w-1 h-8 bg-orange-500 rounded-full" />
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-black text-white tracking-tight">Tutti gli Aggiornamenti</h2>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-full bg-white/5 border border-white/10 text-zinc-300">
              <BookOpen className="w-3 h-3" />
              catalogo completo
            </span>
          </div>
        </motion.div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-4 sm:gap-5">
            {Array.from({ length: PAGE_SIZE }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : (
          <motion.div
            variants={gridContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.05 }}
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-4 sm:gap-5"
          >
            {items.map((item) => {
              const latest = item.latestChapters?.[0];
              return (
                <motion.div
                  key={item.id}
                  variants={gridItem}
                  whileHover={{ y: -3 }}
                  transition={{ type: "spring", stiffness: 300, damping: 22 }}
                  onClick={() => router.push(`/series/${item.id}`)}
                  className="group cursor-pointer"
                >
                  <div className="relative overflow-hidden rounded-xl border border-zinc-800/50 group-hover:border-orange-500/30 transition-all duration-300 mb-2.5 aspect-[3/4] shadow-lg group-hover:shadow-orange-500/10">
                    <img
                      src={toImageUrl(item.coverImagePath)}
                      alt={item.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

                    {latest && (
                      <div className="absolute bottom-0 left-0 right-0 p-2">
                        <div className="flex flex-col gap-1">
                          {item.latestChapters.slice(0, 2).map((ch) => (
                            <button
                              key={ch.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                router.push(`/read/${ch.id}`);
                              }}
                              className="text-xs bg-black/70 hover:bg-orange-500/90 text-white hover:text-black font-medium px-2 py-1 rounded-md transition-all duration-200 text-left backdrop-blur-sm border border-white/10 hover:border-transparent"
                            >
                              Cap. {ch.chapterNumber}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <h3 className="text-white text-xs sm:text-sm font-semibold leading-tight truncate group-hover:text-orange-400 transition-colors duration-200 mb-1">
                    {item.title}
                  </h3>
                  {latest && (
                    <div className="flex items-center gap-1 text-zinc-500 text-xs">
                      <Clock className="w-3 h-3 flex-shrink-0" />
                      <span>{formatTimeAgo(latest.createdAt)}</span>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </motion.div>
        )}

        {/* Empty state */}
        {!loading && items.length === 0 && (
          <div className="text-center py-24">
            <BookOpen className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
            <p className="text-zinc-500 text-lg font-medium">Nessun aggiornamento disponibile</p>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-1.5 mt-12">
            <button
              onClick={() => goToPage(page - 1)}
              disabled={page === 1}
              className="w-9 h-9 flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {getPageNumbers().map((p, i) =>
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
    </section>
  );
}
