"use client";

// app/not-found.tsx
// Global 404 page — App Router picks this up automatically for unmatched routes.
// Uses "use client" for router.back() support.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Top accent bar */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-orange-500 to-transparent" />

      {/* Background glow */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full pointer-events-none opacity-10"
        style={{
          background: "radial-gradient(circle, rgba(249,115,22,0.6) 0%, transparent 65%)",
        }}
      />

      {/* Card */}
      <div className="relative z-10 w-full max-w-lg flex flex-col items-center text-center gap-6 bg-zinc-950 border border-zinc-800/60 rounded-2xl p-8 sm:p-12 shadow-[0_0_60px_rgba(0,0,0,0.6)]">
        {/* 404 number */}
        <div className="flex flex-col items-center gap-2">
          <span
            className="text-[96px] sm:text-[120px] font-black leading-none tracking-tighter tabular-nums"
            style={{
              background: "linear-gradient(135deg, #f97316 0%, #fb923c 50%, rgba(249,115,22,0.4) 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            404
          </span>
          <div className="h-px w-16 bg-gradient-to-r from-transparent via-orange-500 to-transparent" />
        </div>

        {/* Labels */}
        <div className="flex flex-col gap-2">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-500">Errore</p>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Pagina non trovata</h1>
          <p className="text-sm text-zinc-500 leading-relaxed max-w-xs mx-auto">
            La pagina che stai cercando non esiste o è stata spostata. Controlla l&apos;URL oppure usa i link qui sotto.
          </p>
        </div>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full mt-2">
          <Button
            asChild
            className="flex-1 h-11 gap-2 font-bold bg-orange-500 hover:bg-orange-400 text-black shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all"
          >
            <Link href="/dashboard">
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            className="flex-1 h-11 gap-2 font-semibold bg-zinc-900 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800 text-white transition-all"
          >
            <Link href="/library">
              <BookOpen className="h-4 w-4" />
              Libreria
            </Link>
          </Button>
        </div>

        {/* Back link */}
        <button type="button" onClick={() => router.back()} className="flex items-center gap-1.5 text-xs text-zinc-600 hover:text-zinc-400 transition-colors">
          <ArrowLeft className="h-3.5 w-3.5" />
          Torna indietro
        </button>
      </div>

      {/* Bottom accent bar */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-zinc-800 to-transparent" />
    </div>
  );
}
