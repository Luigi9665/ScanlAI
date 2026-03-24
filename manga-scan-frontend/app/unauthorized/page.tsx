"use client";

// app/unauthorized/page.tsx
// Shown when useRequireEditorOrAdmin() redirects a user without the correct role.
// Reads the current token to display the username if available.

import { useEffect, useState } from "react";
import Link from "next/link";
import { Home, LogIn, ShieldAlert, User } from "lucide-react";
import { Button } from "@/components/ui/button";

// ─── Minimal token reader (no external dependency) ────────────────────────────

function readUsernameFromToken(): string | null {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem("accessToken");
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name"] ?? payload.name ?? payload.sub ?? null;
  } catch {
    return null;
  }
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function UnauthorizedPage() {
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadUsername = async () => {
      if (!isMounted) return;
      const value = readUsernameFromToken();
      if (isMounted) setUsername(value);
    };

    loadUsername();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Top accent bar — red tint for warning context */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-red-500/60 to-transparent" />

      {/* Background glow — warmer warning palette */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full pointer-events-none opacity-10"
        style={{
          background: "radial-gradient(circle, rgba(239,68,68,0.5) 0%, rgba(249,115,22,0.3) 50%, transparent 70%)",
        }}
      />

      {/* Card */}
      <div className="relative z-10 w-full max-w-md flex flex-col items-center text-center gap-6 bg-zinc-950 border border-red-900/30 rounded-2xl p-8 sm:p-12 shadow-[0_0_60px_rgba(0,0,0,0.7)]">
        {/* Icon cluster */}
        <div className="relative">
          <div className="w-20 h-20 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
            <ShieldAlert className="w-10 h-10 text-red-400" />
          </div>
          {/* Orange accent dot */}
          <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-orange-500 border-2 border-black animate-pulse" />
        </div>

        {/* Labels */}
        <div className="flex flex-col gap-2">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-red-400">Accesso negato</p>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Area riservata</h1>
          <p className="text-sm text-zinc-500 leading-relaxed max-w-xs mx-auto">
            Non hai i permessi necessari per accedere a questa sezione. È richiesto un account con ruolo{" "}
            <span className="text-orange-400 font-semibold">Editor</span> o <span className="text-orange-400 font-semibold">Admin</span>.
          </p>
        </div>

        {/* Current user badge */}
        <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 w-full justify-center">
          <User className="h-4 w-4 text-zinc-600 flex-shrink-0" />
          <span className="text-sm text-zinc-500">
            {username ? (
              <>
                Connesso come <span className="font-semibold text-zinc-300">{username}</span>
              </>
            ) : (
              <span className="italic">Nessun utente rilevato</span>
            )}
          </span>
        </div>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full mt-2">
          <Button
            asChild
            className="flex-1 h-11 gap-2 font-bold bg-orange-500 hover:bg-orange-400 text-black shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all"
          >
            <Link href="/">
              <Home className="h-4 w-4" />
              Torna alla home
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            className="flex-1 h-11 gap-2 font-semibold bg-zinc-900 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800 text-white transition-all"
          >
            <Link href="/login">
              <LogIn className="h-4 w-4" />
              Vai al login
            </Link>
          </Button>
        </div>

        {/* Fine print */}
        <p className="text-xs text-zinc-700">
          Credi sia un errore? <span className="text-zinc-600">Contatta un amministratore per richiedere l&apos;accesso.</span>
        </p>
      </div>

      {/* Bottom accent bar */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-zinc-800 to-transparent" />
    </div>
  );
}
