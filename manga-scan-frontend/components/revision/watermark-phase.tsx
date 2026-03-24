"use client";

import { WatermarkEditor, WatermarkState } from "./watermark-editor";
import { CheckCircle2, AlertCircle } from "lucide-react";

interface WatermarkPhaseProps {
  title?: string;
  watermark: WatermarkState;
  confirmedCount: number;
  totalCount: number;
  onConfirm: (panelId: number) => void;
  onClear: (panelId: number) => void;
  onRevoke: (panelId: number) => void;
}

export function WatermarkPhase({ title = "Logo Asura Scans", watermark, confirmedCount, totalCount, onConfirm, onClear, onRevoke }: WatermarkPhaseProps) {
  const allDone = confirmedCount === totalCount && totalCount > 0;
  const progress = totalCount > 0 ? Math.round((confirmedCount / totalCount) * 100) : 0;
  const remaining = totalCount - confirmedCount;

  return (
    <section className="flex flex-col gap-5 min-w-0 w-full">
      {/* Section header */}
      <header className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-1 h-6 bg-orange-500 rounded-full flex-shrink-0" />
            <h3 className="text-base font-black text-white tracking-tight leading-tight truncate">{title}</h3>
          </div>

          {/* Completion badge */}
          <div
            className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border flex-shrink-0 transition-all duration-300 ${
              allDone ? "bg-green-500/10 border-green-500/30 text-green-400" : "bg-zinc-900 border-zinc-800 text-zinc-400"
            }`}
          >
            {allDone ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 text-orange-400" />}
            <span>
              {confirmedCount}
              <span className="text-zinc-600 mx-0.5">/</span>
              {totalCount}
            </span>
            <span className="hidden sm:inline text-zinc-500 font-medium">confermati</span>
          </div>
        </div>

        {/* Progress bar + helper text */}
        <div className="space-y-1">
          <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ease-out ${allDone ? "bg-green-500" : "bg-orange-500"}`}
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-zinc-600 font-medium">
            {allDone
              ? "Tutti i pannelli confermati — puoi procedere in sicurezza."
              : `${remaining} pannell${remaining === 1 ? "o" : "i"} ancora da confermare prima di procedere.`}
          </p>
        </div>
      </header>

      {/* Divider */}
      <div className="h-px bg-zinc-800/50" />

      {/* Watermark editor */}
      <WatermarkEditor watermark={watermark} onConfirm={onConfirm} onClear={onClear} onRevoke={onRevoke} />
    </section>
  );
}
