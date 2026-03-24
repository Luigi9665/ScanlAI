"use client";

import { useRef } from "react";
import Link from "next/link";
import {
  motion,
  useScroll,
  useTransform,
  useReducedMotion,
} from "framer-motion";
import {
  BookOpen,
  ChevronRight,
  Sparkles,
  Zap,
  Globe2,
  Star,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Variants                                                              */
/* ------------------------------------------------------------------ */

const heroContainer = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.1, delayChildren: 0.05 },
  },
};

const heroItem = {
  hidden: { opacity: 0, y: 28, filter: "blur(6px)" },
  show: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.65, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

/* ------------------------------------------------------------------ */
/* Floating Mockup                                                       */
/* ------------------------------------------------------------------ */

function HeroMockup({ shouldReduce }: { shouldReduce: boolean }) {
  const floatAnim = shouldReduce ? {} : { y: [0, -14, 0] };
  const floatTrans = shouldReduce
    ? {}
    : ({ duration: 5, repeat: Infinity, ease: "easeInOut" } as const);

  const chip1Anim = shouldReduce ? {} : { x: [0, 4, 0], y: [0, -3, 0] };
  const chip1Trans = shouldReduce
    ? {}
    : ({
        duration: 3.5,
        repeat: Infinity,
        ease: "easeInOut",
      } as const);

  const chip2Anim = shouldReduce ? {} : { x: [0, -3, 0], y: [0, 5, 0] };
  const chip2Trans = shouldReduce
    ? {}
    : ({
        duration: 4,
        repeat: Infinity,
        ease: "easeInOut",
        delay: 0.6,
      } as const);

  return (
    <div className="relative flex justify-center lg:justify-end mt-12 lg:mt-0">
      <motion.div
        initial={{ opacity: 0, x: 48, filter: "blur(10px)" }}
        animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
        transition={{ duration: 0.85, delay: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="relative"
      >
        <motion.div animate={floatAnim} transition={floatTrans} className="relative">
          {/* Depth cards */}
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-2xl bg-zinc-900/50 border border-zinc-800/40 rotate-[7deg] -translate-x-2.5 -translate-y-2.5"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-2xl bg-zinc-900/75 border border-zinc-800/60 rotate-[3.5deg] -translate-x-1 -translate-y-1"
          />

          {/* Main card */}
          <div className="relative w-64 sm:w-72 bg-zinc-900/95 backdrop-blur-xl border border-zinc-800 rounded-2xl overflow-hidden shadow-[0_32px_80px_-12px_rgba(0,0,0,0.95)]">
            {/* Window chrome */}
            <div className="flex items-center gap-1.5 px-4 py-3 border-b border-zinc-800/80">
              <div className="w-2.5 h-2.5 rounded-full bg-zinc-700" aria-hidden="true" />
              <div className="w-2.5 h-2.5 rounded-full bg-zinc-700" aria-hidden="true" />
              <div className="w-2.5 h-2.5 rounded-full bg-zinc-700" aria-hidden="true" />
              <div className="ml-auto flex items-center gap-0.5" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star key={i} className="w-2.5 h-2.5 fill-orange-400 text-orange-400" />
                ))}
              </div>
            </div>

            {/* Cover area */}
            <div className="relative aspect-[3/4] bg-gradient-to-br from-zinc-800 via-zinc-800/80 to-zinc-900 overflow-hidden">
              <div
                className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(249,115,22,0.15),transparent_60%)]"
                aria-hidden="true"
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <BookOpen className="w-14 h-14 text-zinc-700" aria-hidden="true" />
              </div>
              {/* Accent line */}
              <div
                className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-orange-500/70 via-orange-400 to-orange-500/70"
                aria-hidden="true"
              />
              {/* Bottom gradient */}
              <div
                className="absolute bottom-0 inset-x-0 h-2/3 bg-gradient-to-t from-black/80 to-transparent"
                aria-hidden="true"
              />
              {/* Chapter badge */}
              <div className="absolute top-3 left-3">
                <span className="text-[10px] font-bold bg-orange-500 text-black px-2 py-0.5 rounded-md shadow-lg shadow-orange-500/40">
                  Cap. 42
                </span>
              </div>
              {/* Chapter chips */}
              <div className="absolute bottom-3 inset-x-3 flex gap-1.5">
                {[42, 41, 40].map((n) => (
                  <div
                    key={n}
                    className="flex-1 text-center text-[10px] font-medium bg-black/70 text-zinc-300 py-1.5 rounded-lg border border-white/10 backdrop-blur-sm"
                  >
                    {n}
                  </div>
                ))}
              </div>
            </div>

            {/* Card footer */}
            <div className="px-4 py-3 space-y-2">
              <div className="h-2.5 rounded-full bg-zinc-700 w-4/5" aria-hidden="true" />
              <div className="h-2 rounded-full bg-zinc-800 w-3/5" aria-hidden="true" />
              <div className="pt-1">
                <div className="h-1 rounded-full bg-zinc-800 overflow-hidden" aria-hidden="true">
                  <motion.div
                    initial={{ width: "0%" }}
                    animate={{ width: "68%" }}
                    transition={{ delay: 1.3, duration: 1.4, ease: "easeOut" }}
                    className="h-full bg-gradient-to-r from-orange-500 to-orange-400 rounded-full"
                  />
                </div>
                <div className="flex justify-between mt-1">
                  <span className="text-[9px] text-zinc-600">Progresso</span>
                  <span className="text-[9px] text-orange-400 font-medium">68%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Floating chip 1 — OCR */}
          <motion.div
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 1.0, duration: 0.4, ease: "backOut" }}
            className="absolute -top-5 -right-5 sm:-right-10"
          >
            <motion.div
              animate={chip1Anim}
              transition={chip1Trans}
              className="flex items-center gap-2 bg-zinc-900/95 backdrop-blur-xl border border-orange-500/30 rounded-xl px-3 py-2 shadow-lg shadow-orange-500/10"
            >
              <div className="w-6 h-6 rounded-lg bg-orange-500/15 flex items-center justify-center flex-shrink-0">
                <Zap className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-white leading-none">OCR Completato</p>
                <p className="text-[9px] text-zinc-500 mt-0.5">142 tavole · 100%</p>
              </div>
            </motion.div>
          </motion.div>

          {/* Floating chip 2 — ITA */}
          <motion.div
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 1.2, duration: 0.4, ease: "backOut" }}
            className="absolute -bottom-5 -left-5 sm:-left-10"
          >
            <motion.div
              animate={chip2Anim}
              transition={chip2Trans}
              className="flex items-center gap-2 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/60 rounded-xl px-3 py-2 shadow-lg"
            >
              <div className="w-6 h-6 rounded-lg bg-zinc-800 flex items-center justify-center flex-shrink-0">
                <Globe2 className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-white leading-none">Traduzione ITA</p>
                <p className="text-[9px] text-zinc-500 mt-0.5">Community · Gratis</p>
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero Section                                                          */
/* ------------------------------------------------------------------ */

export default function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const shouldReduce = useReducedMotion() ?? false;

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  const bgY = useTransform(scrollYProgress, [0, 1], ["0%", "22%"]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.55], [1, 0]);

  return (
    <section
      ref={sectionRef}
      className="relative min-h-screen flex items-center overflow-hidden bg-zinc-950"
      aria-label="Benvenuto in Aithon Scan"
    >
      {/* ── Parallax background ── */}
      <motion.div
        style={{ y: shouldReduce ? undefined : bgY }}
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
      >
        {/* Grid */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(rgba(249,115,22,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(249,115,22,0.055) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />
        {/* Orb 1 */}
        <motion.div
          animate={
            shouldReduce
              ? {}
              : { scale: [1, 1.22, 1], opacity: [0.18, 0.28, 0.18] }
          }
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/4 left-1/4 w-[480px] h-[480px] rounded-full blur-[100px]"
          style={{
            background:
              "radial-gradient(circle, rgba(249,115,22,0.5) 0%, transparent 70%)",
          }}
        />
        {/* Orb 2 */}
        <motion.div
          animate={
            shouldReduce
              ? {}
              : { scale: [1, 1.15, 1], opacity: [0.1, 0.18, 0.1] }
          }
          transition={{
            duration: 11,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 2.5,
          }}
          className="absolute bottom-1/3 right-1/4 w-[360px] h-[360px] rounded-full blur-[80px]"
          style={{
            background:
              "radial-gradient(circle, rgba(249,115,22,0.35) 0%, transparent 70%)",
          }}
        />
      </motion.div>

      {/* Bottom fade */}
      <div
        className="absolute bottom-0 inset-x-0 h-48 bg-gradient-to-t from-zinc-950 via-zinc-950/60 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      {/* ── Content ── */}
      <motion.div
        style={shouldReduce ? undefined : { opacity: contentOpacity }}
        className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-24"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          {/* Left: staggered text */}
          <motion.div
            variants={heroContainer}
            initial="hidden"
            animate="show"
            className="text-center lg:text-left order-1"
          >
            {/* Badge */}
            <motion.div variants={heroItem} className="mb-6">
              <span className="inline-flex items-center gap-2 bg-orange-500/10 border border-orange-500/20 text-orange-400 text-xs font-semibold px-4 py-1.5 rounded-full backdrop-blur-sm">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                La tua piattaforma manga/manhwa italiana
              </span>
            </motion.div>

            {/* Headline */}
            <motion.h1
              variants={heroItem}
              className="font-black text-white leading-[0.92] tracking-tighter mb-5"
            >
              <span className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl block">
                Leggi i tuoi{" "}
                <span
                  className="text-transparent"
                  style={{ WebkitTextStroke: "2px rgba(249,115,22,0.65)" }}
                >
                  Manhwa
                </span>
              </span>
              <span className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl block text-orange-500">
                preferiti
              </span>
              <span className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl block text-white/55 mt-1">
                in Italiano
              </span>
            </motion.h1>

            {/* Subtitle */}
            <motion.p
              variants={heroItem}
              className="text-zinc-400 text-lg sm:text-xl max-w-xl mx-auto lg:mx-0 mb-8 leading-relaxed"
            >
              Scopri le ultime uscite manga e manhwa tradotte dalla nostra
              community.{" "}
              <span className="text-white/80 font-medium">Gratis, sempre.</span>
            </motion.p>

            {/* CTAs */}
            <motion.div
              variants={heroItem}
              className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 mb-12"
            >
              <motion.div
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 400, damping: 20 }}
              >
                <Link
                  href="/library"
                  className="inline-flex items-center gap-2.5 bg-orange-500 text-black font-bold text-base px-7 py-3.5 rounded-xl shadow-[0_0_0_0_rgba(249,115,22,0)] hover:shadow-[0_0_40px_0_rgba(249,115,22,0.55)] transition-shadow duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
                >
                  <BookOpen className="w-5 h-5" aria-hidden="true" />
                  Esplora la Libreria
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </motion.div>

              <motion.div
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 400, damping: 20 }}
              >
                <a
                  href="#latest-chapters"
                  className="inline-flex items-center gap-2.5 bg-white/5 hover:bg-white/10 text-white font-semibold text-base px-7 py-3.5 rounded-xl border border-white/10 hover:border-white/20 transition-all duration-200 backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                >
                  Ultimi Capitoli
                </a>
              </motion.div>
            </motion.div>

            {/* Stats */}
            <motion.div
              variants={heroItem}
              className="flex items-center justify-center lg:justify-start gap-8 sm:gap-10 pt-6 border-t border-white/5"
            >
              {(
                [
                  { value: "100+", label: "Serie" },
                  { value: "1K+", label: "Capitoli" },
                  { value: "ITA", label: "Traduzioni" },
                ] as const
              ).map(({ value, label }) => (
                <div key={label} className="text-center lg:text-left">
                  <p className="text-2xl sm:text-3xl font-black text-orange-500 tabular-nums">
                    {value}
                  </p>
                  <p className="text-xs sm:text-sm text-zinc-500 mt-0.5 font-medium">
                    {label}
                  </p>
                </div>
              ))}
            </motion.div>
          </motion.div>

          {/* Right: floating mockup */}
          <div className="order-2">
            <HeroMockup shouldReduce={shouldReduce} />
          </div>
        </div>
      </motion.div>
    </section>
  );
}
