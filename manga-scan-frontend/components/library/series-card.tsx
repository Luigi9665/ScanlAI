"use client";

import { useRouter } from "next/navigation";
import { BookOpen } from "lucide-react";
import { motion } from "framer-motion";
import { toImageUrl } from "@/lib/image";

interface SeriesCardItem {
  id: number;
  title: string;
  coverImagePath: string;
  genres: string[];
  status: string;
  publishedChaptersCount: number;
}

interface SeriesCardProps {
  series: SeriesCardItem;
}

const STATUS_STYLES: Record<string, { bg: string; text: string; dot: string }> = {
  Ongoing: {
    bg: "bg-green-500/10",
    text: "text-green-400",
    dot: "bg-green-400",
  },
  Completed: {
    bg: "bg-blue-500/10",
    text: "text-blue-400",
    dot: "bg-blue-400",
  },
  Paused: {
    bg: "bg-yellow-500/10",
    text: "text-yellow-400",
    dot: "bg-yellow-400",
  },
  Dropped: {
    bg: "bg-red-500/10",
    text: "text-red-400",
    dot: "bg-red-400",
  },
};

const STATUS_LABELS: Record<string, string> = {
  Ongoing: "In corso",
  Completed: "Completato",
  Paused: "In pausa",
  Dropped: "Abbandonato",
};

export default function SeriesCard({ series }: SeriesCardProps) {
  const router = useRouter();
  const statusStyle = STATUS_STYLES[series.status] ?? STATUS_STYLES.Ongoing;

  return (
    <motion.div
      onClick={() => router.push(`/series/${series.id}`)}
      className="group cursor-pointer"
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
    >
      <div className="relative overflow-hidden rounded-xl border border-zinc-800/50 group-hover:border-orange-500/30 transition-all duration-300 aspect-[3/4] mb-3 shadow-lg group-hover:shadow-orange-500/10">
        <img
          src={toImageUrl(series.coverImagePath)}
          alt={series.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />

        {/* Gradient overlay sempre presente, più forte in basso */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

        {/* Status badge */}
        <div className="absolute top-2 right-2">
          <div
            className={`flex items-center gap-1.5 ${statusStyle.bg} ${statusStyle.text} text-[11px] font-semibold px-2 py-1 rounded-md backdrop-blur-sm border border-white/10`}
          >
            <div className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />
            {STATUS_LABELS[series.status] ?? series.status}
          </div>
        </div>

        {/* Info in basso: visibili, ma enfatizzate on hover */}
        <div className="absolute bottom-0 left-0 right-0 p-2.5">
          <div className="flex flex-wrap gap-1 mb-1.5">
            {series.genres.slice(0, 3).map((genre) => (
              <span
                key={genre}
                className="text-[11px] bg-black/70 text-zinc-200 px-2 py-0.5 rounded-md backdrop-blur-sm border border-white/10 group-hover:border-orange-400/40 transition-colors"
              >
                {genre}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-300">
            <BookOpen className="w-3 h-3" />
            <span>{series.publishedChaptersCount} capitoli</span>
          </div>
        </div>
      </div>

      <h3 className="text-white text-xs sm:text-sm font-semibold leading-tight line-clamp-2 group-hover:text-orange-400 transition-colors duration-200 mb-1.5">
        {series.title}
      </h3>

      <div className="flex items-center gap-1.5 flex-wrap">
        {series.genres.slice(0, 2).map((genre) => (
          <span key={genre} className="text-[11px] text-zinc-500 bg-zinc-900 px-2 py-0.5 rounded-md border border-zinc-800">
            {genre}
          </span>
        ))}
        {series.genres.length > 2 && <span className="text-[11px] text-zinc-600">+{series.genres.length - 2}</span>}
      </div>
    </motion.div>
  );
}
