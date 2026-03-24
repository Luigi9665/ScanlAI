// components/home/home-content-shell.tsx
"use client";

import type { ReactNode } from "react";

interface HomeContentShellProps {
  children: ReactNode;
}

export function HomeContentShell({ children }: HomeContentShellProps) {
  return (
    <section className="relative overflow-hidden bg-zinc-950">
      {/* Seamless top fade — blends with FeatureGrid above */}
      <div
        className="absolute top-0 inset-x-0 h-32 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            "linear-gradient(to bottom, rgba(9,9,11,0) 0%, rgba(9,9,11,1) 100%)",
        }}
      />

      {/* Single, directional ambient glow — consistent with hero / feature grid */}
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(ellipse 80% 35% at 50% 0%, rgba(249,115,22,0.06) 0%, transparent 100%)",
        }}
      />

      {/* Subtle grid texture — echoes hero section */}
      <div
        className="absolute inset-0 opacity-[0.025] pointer-events-none"
        aria-hidden="true"
        style={{
          backgroundImage:
            "linear-gradient(rgba(249,115,22,1) 1px, transparent 1px), linear-gradient(90deg, rgba(249,115,22,1) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />

      {/* Bottom vignette */}
      <div
        className="absolute bottom-0 inset-x-0 h-48 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            "linear-gradient(to top, rgba(9,9,11,1) 0%, transparent 100%)",
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10 sm:space-y-14">
        {children}
      </div>
    </section>
  );
}
