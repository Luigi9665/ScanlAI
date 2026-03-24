"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { BookOpen, Calendar, ChevronRight, Tag, ArrowLeft, Loader2, User, Palette, Building2 } from "lucide-react";
import { motion } from "framer-motion";
import { axiosInstance } from "@/lib/axios";
import { toImageUrl } from "@/lib/image";

/* ------------------------------------------------------------------ */
/* Types                                                                 */
/* ------------------------------------------------------------------ */

interface PublicChapter {
  id: number;
  chapterNumber: number;
  createdAt: string;
}

interface PublicSeriesDetail {
  id: number;
  title: string;
  description: string;
  coverImagePath: string;
  status: string;
  genres: string[];
  author?: string;
  artist?: string;
  studio?: string;
  chapters: PublicChapter[];
}

/* ------------------------------------------------------------------ */
/* Constants                                                             */
/* ------------------------------------------------------------------ */

const STATUS_STYLES: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  Ongoing: { bg: "bg-green-500/15", text: "text-green-400", dot: "bg-green-400", label: "In corso" },
  Completed: { bg: "bg-blue-500/15", text: "text-blue-400", dot: "bg-blue-400", label: "Completato" },
  Paused: { bg: "bg-yellow-500/15", text: "text-yellow-400", dot: "bg-yellow-400", label: "In pausa" },
  Dropped: { bg: "bg-red-500/15", text: "text-red-400", dot: "bg-red-400", label: "Abbandonato" },
};

/* ------------------------------------------------------------------ */
/* Framer variants                                                       */
/* ------------------------------------------------------------------ */

const heroVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1, delayChildren: 0.15 } },
};

const heroItem = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as const } },
};

const chapterContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.025, delayChildren: 0.1 } },
};

const chapterItem = {
  hidden: { opacity: 0, x: -12 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] as const } },
};

/* ------------------------------------------------------------------ */
/* Helpers                                                               */
/* ------------------------------------------------------------------ */

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/* ------------------------------------------------------------------ */
/* Page component                                                        */
/* ------------------------------------------------------------------ */

export default function SeriesDetailPage() {
  const params = useParams();
  const router = useRouter();
  const seriesId = params.id as string;

  const [series, setSeries] = useState<PublicSeriesDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);

  useEffect(() => {
    const fetchSeries = async () => {
      try {
        const { data } = await axiosInstance.get<PublicSeriesDetail>(`PublicReader/series/${seriesId}`);
        setSeries(data);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchSeries();
  }, [seriesId]);

  /* ---- Loading state ---- */
  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-orange-500 animate-spin" />
      </div>
    );
  }

  /* ---- Error state ---- */
  if (error || !series) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center gap-4">
        <BookOpen className="w-12 h-12 text-zinc-700" />
        <p className="text-zinc-400 text-lg">Serie non trovata</p>
        <button onClick={() => router.push("/library")} className="text-orange-500 hover:text-orange-400 text-sm flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Torna alla libreria
        </button>
      </div>
    );
  }

  const statusStyle = STATUS_STYLES[series.status] ?? STATUS_STYLES.Ongoing;
  const sortedChapters = [...series.chapters].sort((a, b) => b.chapterNumber - a.chapterNumber);

  const DESCRIPTION_LIMIT = 300;
  const shouldTruncate = series.description.length > DESCRIPTION_LIMIT;
  const displayedDesc = showFullDesc || !shouldTruncate ? series.description : series.description.slice(0, DESCRIPTION_LIMIT) + "...";

  const navigateToLibrary = (param: string, value: string) => router.push(`/library?${param}=${encodeURIComponent(value)}`);

  return (
    <div className="relative min-h-screen overflow-hidden bg-zinc-950">
      {/* Ambient glow */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background: "radial-gradient(ellipse 70% 40% at 50% 0%, rgba(249,115,22,0.07) 0%, transparent 100%)",
        }}
      />

      {/* Hero banner — blurred cover */}
      <div className="relative h-56 sm:h-72 overflow-hidden">
        <img src={toImageUrl(series.coverImagePath)} alt="" aria-hidden="true" className="w-full h-full object-cover blur-sm scale-110 opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/70 to-zinc-950/30" />
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-24 relative z-10 pb-24">
        {/* Back */}
        <button onClick={() => router.back()} className="flex items-center gap-2 text-zinc-500 hover:text-white text-sm mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Indietro
        </button>

        {/* Main grid */}
        <div className="flex flex-col md:flex-row gap-8">
          {/* ---- Cover + CTAs ---- */}
          <motion.div
            className="flex-shrink-0 md:sticky md:top-24 self-start"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <div className="w-44 sm:w-52 md:w-56 mx-auto md:mx-0 rounded-2xl overflow-hidden border border-zinc-800/60 shadow-2xl shadow-black/70">
              <img src={toImageUrl(series.coverImagePath)} alt={series.title} className="w-full aspect-[3/4] object-cover" />
            </div>

            <div className="mt-4 flex flex-col gap-2.5 w-44 sm:w-52 md:w-56 mx-auto md:mx-0">
              {sortedChapters.length > 0 && (
                <button
                  onClick={() => router.push(`/read/${sortedChapters[sortedChapters.length - 1].id}`)}
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-orange-500 to-orange-400 hover:from-orange-400 hover:to-orange-300 text-black font-bold py-2.5 px-4 rounded-xl text-sm transition-all duration-200 shadow-lg shadow-orange-500/25"
                >
                  <BookOpen className="w-4 h-4" />
                  Inizia a leggere
                </button>
              )}
              {sortedChapters.length > 1 && (
                <button
                  onClick={() => router.push(`/read/${sortedChapters[0].id}`)}
                  className="w-full flex items-center justify-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition-all duration-200 border border-zinc-800 hover:border-zinc-700"
                >
                  <ChevronRight className="w-4 h-4" />
                  Ultimo capitolo
                </button>
              )}
            </div>
          </motion.div>

          {/* ---- Details ---- */}
          <motion.div className="flex-1 min-w-0" variants={heroVariants} initial="hidden" animate="visible">
            {/* Title + status */}
            <motion.div variants={heroItem} className="flex items-start gap-3 flex-wrap mb-4">
              <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight flex-1">{series.title}</h1>
              <div
                className={`flex items-center gap-1.5 ${statusStyle.bg} ${statusStyle.text} text-xs font-bold px-3 py-1.5 rounded-full flex-shrink-0 border border-white/5`}
              >
                <div className={`w-2 h-2 rounded-full ${statusStyle.dot}`} />
                {statusStyle.label}
              </div>
            </motion.div>

            {/* Creator metadata — clickable badges */}
            {(series.author || series.artist || series.studio) && (
              <motion.div variants={heroItem} className="flex flex-wrap gap-2 mb-5">
                {series.author && (
                  <button
                    onClick={() => navigateToLibrary("author", series.author!)}
                    className="flex items-center gap-1.5 text-xs text-zinc-400 bg-zinc-900 border border-zinc-800 hover:border-orange-500/40 hover:text-orange-400 px-2.5 py-1.5 rounded-lg transition-all duration-200"
                  >
                    <User className="w-3 h-3" />
                    {series.author}
                  </button>
                )}
                {series.artist && series.artist !== series.author && (
                  <button
                    onClick={() => navigateToLibrary("artist", series.artist!)}
                    className="flex items-center gap-1.5 text-xs text-zinc-400 bg-zinc-900 border border-zinc-800 hover:border-orange-500/40 hover:text-orange-400 px-2.5 py-1.5 rounded-lg transition-all duration-200"
                  >
                    <Palette className="w-3 h-3" />
                    {series.artist}
                  </button>
                )}
                {series.studio && (
                  <button
                    onClick={() => navigateToLibrary("studio", series.studio!)}
                    className="flex items-center gap-1.5 text-xs text-zinc-400 bg-zinc-900 border border-zinc-800 hover:border-orange-500/40 hover:text-orange-400 px-2.5 py-1.5 rounded-lg transition-all duration-200"
                  >
                    <Building2 className="w-3 h-3" />
                    {series.studio}
                  </button>
                )}
              </motion.div>
            )}

            {/* Genre badges — clickable */}
            {series.genres.length > 0 && (
              <motion.div variants={heroItem} className="flex flex-wrap gap-2 mb-6">
                {series.genres.map((genre) => (
                  <button
                    key={genre}
                    onClick={() => navigateToLibrary("genres", genre)}
                    className="flex items-center gap-1 text-xs text-zinc-400 bg-zinc-900 border border-zinc-800 hover:border-orange-500/40 hover:text-orange-400 px-2.5 py-1 rounded-lg transition-all duration-200"
                  >
                    <Tag className="w-3 h-3" />
                    {genre}
                  </button>
                ))}
              </motion.div>
            )}

            {/* Description */}
            {series.description && (
              <motion.div variants={heroItem} className="mb-6">
                <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">Sinossi</h3>
                <p className="text-zinc-300 text-sm leading-relaxed">{displayedDesc}</p>
                {shouldTruncate && (
                  <button
                    onClick={() => setShowFullDesc(!showFullDesc)}
                    className="text-orange-500 hover:text-orange-400 text-xs mt-2 font-medium transition-colors"
                  >
                    {showFullDesc ? "Mostra meno" : "Leggi di più"}
                  </button>
                )}
              </motion.div>
            )}

            {/* Stats row */}
            <motion.div variants={heroItem} className="flex flex-wrap gap-4 p-4 bg-zinc-900/60 rounded-xl border border-zinc-800/50">
              <div className="flex items-center gap-2 text-sm text-zinc-400">
                <BookOpen className="w-4 h-4 text-orange-500 flex-shrink-0" />
                <span>
                  <span className="text-white font-semibold">{series.chapters.length}</span> capitoli
                </span>
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* Chapter list */}
        <motion.div
          className="mt-12"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
        >
          <div className="flex items-center gap-3 mb-5">
            <div className="w-1 h-6 bg-orange-500 rounded-full" />
            <h2 className="text-xl font-black text-white">
              Lista Capitoli
              <span className="text-zinc-600 text-base font-normal ml-2">({series.chapters.length})</span>
            </h2>
          </div>

          {sortedChapters.length === 0 ? (
            <div className="text-center py-16 text-zinc-600">Nessun capitolo disponibile</div>
          ) : (
            <motion.div
              variants={chapterContainer}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.05 }}
              className="border border-zinc-800/50 rounded-2xl overflow-hidden bg-zinc-900/40"
            >
              {sortedChapters.map((chapter, idx) => (
                <motion.div
                  key={chapter.id}
                  variants={chapterItem}
                  onClick={() => router.push(`/read/${chapter.id}`)}
                  className={`flex items-center justify-between px-5 py-3.5 cursor-pointer hover:bg-zinc-900 transition-colors duration-150 group ${
                    idx < sortedChapters.length - 1 ? "border-b border-zinc-800/40" : ""
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span className="text-orange-500 font-bold text-sm w-20 flex-shrink-0">Cap. {chapter.chapterNumber}</span>
                    <div className="flex items-center gap-1.5 text-zinc-500 text-xs">
                      <Calendar className="w-3 h-3" />
                      {formatDate(chapter.createdAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-600 group-hover:text-orange-500 font-medium transition-colors">Leggi</span>
                    <ChevronRight className="w-4 h-4 text-zinc-700 group-hover:text-orange-500 group-hover:translate-x-0.5 transition-all duration-200" />
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
