"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  BookOpen,
  Library,
  Zap,
  Globe2,
  Sparkles,
  Users,
  ArrowRight,
  type LucideIcon,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Types                                                                 */
/* ------------------------------------------------------------------ */

interface Feature {
  id: string;
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description: string;
}

/* ------------------------------------------------------------------ */
/* Data                                                                  */
/* ------------------------------------------------------------------ */

const FEATURES: Feature[] = [
  {
    id: "reading",
    icon: BookOpen,
    eyebrow: "Lettore",
    title: "Lettura Manga Immersiva",
    description:
      "Sfoglia i tuoi manga e manhwa preferiti con un'interfaccia ottimizzata per ogni dispositivo. Dal mobile al desktop, la tua esperienza è sempre perfetta.",
  },
  {
    id: "library",
    icon: Library,
    eyebrow: "Catalogo",
    title: "Catalogo Italiano in Crescita",
    description:
      "Centinaia di serie disponibili, aggiornate costantemente dalla nostra community di traduttori appassionati.",
  },
  {
    id: "quality",
    icon: Zap,
    eyebrow: "Qualità",
    title: "Traduzioni di Qualità",
    description:
      "Ogni capitolo tradotto con cura, revisionato e impaginato professionalmente da esperti della lingua.",
  },
  {
    id: "ita",
    icon: Globe2,
    eyebrow: "Lingua",
    title: "Solo in Italiano",
    description:
      "Contenuti esclusivi in italiano, pensati per i lettori italiani. Nessuna traduzione automatica.",
  },
  {
    id: "updates",
    icon: Sparkles,
    eyebrow: "Frequenza",
    title: "Sempre Aggiornato",
    description:
      "Nuovi capitoli ogni settimana. Resta al passo con le release più recenti del momento.",
  },
];

/* ------------------------------------------------------------------ */
/* Motion variants                                                       */
/* ------------------------------------------------------------------ */

const sectionReveal = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

const gridContainer = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.07, delayChildren: 0.05 },
  },
};

const cardVariant = {
  hidden: { opacity: 0, y: 28, filter: "blur(4px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.55, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

/* ------------------------------------------------------------------ */
/* Feature Card                                                          */
/* ------------------------------------------------------------------ */

interface CardProps {
  feature: Feature;
  className?: string;
}

function FeatureCard({ feature, className = "" }: CardProps) {
  const Icon = feature.icon;
  return (
    <motion.div
      variants={cardVariant}
      whileHover={{ scale: 1.018 }}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
      className={`group relative overflow-hidden rounded-2xl border border-zinc-800/50 bg-black/40 backdrop-blur-md p-6 flex flex-col gap-4 cursor-default hover:border-orange-500/40 transition-colors duration-300 ${className}`}
    >
      {/* Hover glow overlay */}
      <div
        className="absolute inset-0 bg-gradient-to-br from-orange-500/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        aria-hidden="true"
      />
      {/* Top accent on hover */}
      <div
        className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-orange-500/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        aria-hidden="true"
      />

      <div>
        <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-orange-500/10 border border-orange-500/20 mb-4">
          <Icon className="w-5 h-5 text-orange-400" aria-hidden="true" />
        </div>
        <span className="block text-[10px] font-bold text-orange-400 uppercase tracking-widest mb-2">
          {feature.eyebrow}
        </span>
        <h3 className="text-lg font-black text-white mb-2 leading-tight">
          {feature.title}
        </h3>
        <p className="text-zinc-400 text-sm leading-relaxed">
          {feature.description}
        </p>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Feature Grid                                                          */
/* ------------------------------------------------------------------ */

export default function FeatureGrid() {
  return (
    <section
      className="relative overflow-hidden bg-zinc-950 py-24 sm:py-32"
      aria-label="Funzionalità principali"
    >
      {/* Radial bg accent */}
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(ellipse 70% 40% at 50% 0%, rgba(249,115,22,0.07) 0%, transparent 70%)",
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <motion.div
          variants={sectionReveal}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.5 }}
          className="text-center mb-14 sm:mb-16"
        >
          <span className="inline-flex items-center gap-2 bg-orange-500/10 border border-orange-500/20 text-orange-400 text-xs font-semibold px-4 py-1.5 rounded-full mb-5">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Perché Aithon Scan
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tighter mb-4">
            Tutto ciò che ami nel manga,
            <br />
            <span className="text-orange-500">in italiano</span>
          </h2>
          <p className="text-zinc-400 text-lg max-w-2xl mx-auto leading-relaxed">
            Una piattaforma costruita dai fan, per i fan. Qualità
            professionale, accesso libero.
          </p>
        </motion.div>

        {/* Bento grid */}
        <motion.div
          variants={gridContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.08 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          {/* ── Card 1: LARGE (col-span-2, tall) ── */}
          <motion.div
            variants={cardVariant}
            whileHover={{ scale: 1.015 }}
            transition={{ type: "spring", stiffness: 300, damping: 24 }}
            className="md:col-span-2 group relative overflow-hidden rounded-2xl border border-zinc-800/50 bg-black/40 backdrop-blur-md p-8 min-h-[280px] flex flex-col justify-between cursor-default hover:border-orange-500/40 transition-colors duration-300"
          >
            <div
              className="absolute inset-0 bg-gradient-to-br from-orange-500/6 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-orange-500/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
              aria-hidden="true"
            />
            {/* Decorative grid pattern inside card */}
            <div
              className="absolute inset-0 opacity-[0.03]"
              aria-hidden="true"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(249,115,22,1) 1px, transparent 1px), linear-gradient(90deg, rgba(249,115,22,1) 1px, transparent 1px)",
                backgroundSize: "30px 30px",
              }}
            />

            <div className="relative">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 mb-5">
                <BookOpen className="w-6 h-6 text-orange-400" aria-hidden="true" />
              </div>
              <span className="block text-[10px] font-bold text-orange-400 uppercase tracking-widest mb-2">
                Lettore
              </span>
              <h3 className="text-2xl font-black text-white mb-3 leading-tight">
                Lettura Manga Immersiva
              </h3>
              <p className="text-zinc-400 leading-relaxed max-w-lg">
                Sfoglia i tuoi manga e manhwa preferiti con un&apos;interfaccia
                ottimizzata per ogni dispositivo. Dal mobile al desktop, la tua
                esperienza di lettura è sempre perfetta.
              </p>
            </div>

            <div className="relative flex items-center justify-between pt-5 border-t border-zinc-800/50">
              <Link
                href="/library"
                className="inline-flex items-center gap-2 text-sm font-semibold text-orange-400 hover:text-orange-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded group/link"
              >
                Sfoglia il Catalogo
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 group-hover/link:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
              {/* Avatar cluster decoration */}
              <div className="flex -space-x-2" aria-hidden="true">
                {["#f97316", "#ea580c", "#c2410c"].map((color, i) => (
                  <div
                    key={i}
                    className="w-7 h-7 rounded-full border-2 border-zinc-950"
                    style={{ background: `${color}25`, borderColor: "#09090b" }}
                  />
                ))}
                <div className="w-7 h-7 rounded-full bg-zinc-800 border-2 border-zinc-950 flex items-center justify-center text-[9px] font-bold text-zinc-400">
                  +99
                </div>
              </div>
            </div>
          </motion.div>

          {/* ── Card 2: Catalog ── */}
          <motion.div
            variants={cardVariant}
            whileHover={{ scale: 1.018 }}
            transition={{ type: "spring", stiffness: 300, damping: 24 }}
            className="group relative overflow-hidden rounded-2xl border border-zinc-800/50 bg-black/40 backdrop-blur-md p-6 min-h-[280px] flex flex-col justify-between cursor-default hover:border-orange-500/40 transition-colors duration-300"
          >
            <div
              className="absolute inset-0 bg-gradient-to-br from-orange-500/6 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-orange-500/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
              aria-hidden="true"
            />
            <div>
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-orange-500/10 border border-orange-500/20 mb-4">
                <Library className="w-5 h-5 text-orange-400" aria-hidden="true" />
              </div>
              <span className="block text-[10px] font-bold text-orange-400 uppercase tracking-widest mb-2">
                Catalogo
              </span>
              <h3 className="text-xl font-black text-white mb-2 leading-tight">
                Catalogo Italiano in Crescita
              </h3>
              <p className="text-zinc-400 text-sm leading-relaxed">
                Centinaia di serie disponibili, aggiornate costantemente dalla
                nostra community.
              </p>
            </div>
            <div className="flex items-end gap-3 pt-4 border-t border-zinc-800/50">
              <span className="text-3xl font-black text-orange-500 tabular-nums leading-none">
                100+
              </span>
              <span className="text-sm text-zinc-500 pb-0.5">serie disponibili</span>
            </div>
          </motion.div>

          {/* ── Cards 3–5: small row ── */}
          {FEATURES.slice(2).map((feature) => (
            <FeatureCard key={feature.id} feature={feature} className="min-h-[180px]" />
          ))}

          {/* ── Card 6: Full-width CTA ── */}
          <motion.div
            variants={cardVariant}
            whileHover={{ scale: 1.008 }}
            transition={{ type: "spring", stiffness: 300, damping: 24 }}
            className="md:col-span-3 group relative overflow-hidden rounded-2xl border border-orange-500/20 bg-gradient-to-br from-orange-500/[0.08] to-black/40 backdrop-blur-md p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 cursor-default hover:border-orange-500/40 transition-colors duration-300"
          >
            <div
              className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_130%,rgba(249,115,22,0.12),transparent)] pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-orange-500/40 to-transparent pointer-events-none"
              aria-hidden="true"
            />
            <div className="relative">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-orange-500/15 border border-orange-500/30 mb-4">
                <Users className="w-5 h-5 text-orange-400" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-black text-white mb-1">
                Gratis per Sempre
              </h3>
              <p className="text-zinc-400 text-sm">
                Accesso gratuito a tutto il catalogo. Nessun abbonamento,
                nessuna sorpresa.
              </p>
            </div>
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
              className="relative flex-shrink-0"
            >
              <Link
                href="/library"
                className="inline-flex items-center gap-2.5 bg-orange-500 hover:bg-orange-400 text-black font-bold px-6 py-3.5 rounded-xl transition-colors shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
              >
                Inizia a Leggere
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
