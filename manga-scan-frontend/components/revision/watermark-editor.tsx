"use client";

import { CheckCircle2, Trash2, MousePointer2, Move, AlertTriangle } from "lucide-react";

export interface WatermarkState {
  panelId: number;
  x: number | null;
  y: number | null;
  width: number | null;
  height: number | null;
  isConfirmed: boolean;
}

interface WatermarkEditorProps {
  watermark: WatermarkState;
  onConfirm: (panelId: number) => void;
  onClear: (panelId: number) => void;
  onRevoke: (panelId: number) => void;
}

export function WatermarkEditor({ watermark, onConfirm, onClear, onRevoke }: WatermarkEditorProps) {
  const hasPosition = watermark.x !== null && watermark.y !== null && watermark.width !== null && watermark.height !== null;

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Instructions */}
      {!watermark.isConfirmed && (
        <div className="flex flex-col gap-2 bg-zinc-900/60 border border-zinc-800/60 rounded-xl p-4">
          <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Come usare</p>
          <div className="flex items-start gap-2.5 text-xs text-zinc-500">
            <MousePointer2 className="w-3.5 h-3.5 text-orange-500 flex-shrink-0 mt-0.5" />
            <span>Clicca sull&apos;immagine per posizionare il rettangolo sul logo.</span>
          </div>
          <div className="flex items-start gap-2.5 text-xs text-zinc-500">
            <Move className="w-3.5 h-3.5 text-orange-500 flex-shrink-0 mt-0.5" />
            <span>Trascina o ridimensiona il box rosso fino a coprire il logo completamente.</span>
          </div>
        </div>
      )}

      {/* Coordinates read-out */}
      <div
        className={`grid grid-cols-2 gap-px rounded-xl overflow-hidden border text-center ${
          watermark.isConfirmed ? "border-green-500/20 bg-green-500/10" : "border-zinc-800/60 bg-zinc-900"
        }`}
      >
        {[
          { label: "Posizione X", value: watermark.x },
          { label: "Posizione Y", value: watermark.y },
          { label: "Larghezza", value: watermark.width },
          { label: "Altezza", value: watermark.height },
        ].map(({ label, value }) => (
          <div key={label} className={`flex flex-col gap-0.5 px-3 py-2.5 ${watermark.isConfirmed ? "bg-green-500/5" : "bg-zinc-950/80"}`}>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-600">{label}</span>
            <span className={`text-sm font-mono font-bold tabular-nums ${watermark.isConfirmed ? "text-green-400" : "text-white"}`}>{value ?? "—"}</span>
          </div>
        ))}
      </div>

      {/* Action area */}
      {!watermark.isConfirmed ? (
        <div className="flex flex-col gap-3">
          {/* PRIMARY: confirm */}
          <button
            type="button"
            onClick={() => onConfirm(watermark.panelId)}
            disabled={!hasPosition}
            title="Conferma posizione del logo"
            aria-label="Conferma logo"
            className="w-full flex items-center justify-center gap-2 h-11 px-5 rounded-xl text-sm font-bold bg-orange-500 hover:bg-orange-400 text-black shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none transition-all duration-200"
          >
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            Conferma Logo
          </button>

          {!hasPosition && <p className="text-xs text-zinc-600 text-center">Clicca sull&apos;immagine per posizionare il box prima di confermare.</p>}

          {/* DESTRUCTIVE: clear */}
          <div className="flex flex-col gap-2 pt-2 border-t border-zinc-800/50">
            <p className="text-xs text-zinc-600 text-center">Nessun logo presente su questo pannello?</p>
            <button
              type="button"
              onClick={() => onClear(watermark.panelId)}
              title="Segna questo pannello come senza logo"
              aria-label="Segna pannello senza logo"
              className="w-full flex items-center justify-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold text-red-400 bg-red-500/5 border border-red-500/20 hover:border-red-500/40 hover:bg-red-500/10 transition-all duration-200"
            >
              <Trash2 className="w-3.5 h-3.5 flex-shrink-0" />
              Nessun logo — Salta
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Status card */}
          <div className="flex items-center gap-3 bg-green-500/10 border border-green-500/20 rounded-xl px-4 py-3">
            <div className="w-8 h-8 rounded-xl bg-green-500/20 border border-green-500/30 flex items-center justify-center flex-shrink-0">
              <CheckCircle2 className="w-4 h-4 text-green-400" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-green-400 leading-tight">Pannello confermato</p>
              <p className="text-xs text-green-600 mt-0.5">{hasPosition ? "Box posizionato e confermato." : "Nessun logo presente per questo pannello."}</p>
            </div>
          </div>

          {/* SECONDARY: revoke */}
          <button
            type="button"
            onClick={() => onRevoke(watermark.panelId)}
            title="Torna alla modifica del box"
            aria-label="Modifica — revoca conferma"
            className="w-full flex items-center justify-center gap-2 h-9 px-4 rounded-xl text-xs font-semibold text-zinc-500 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all duration-200"
          >
            <AlertTriangle className="w-3 h-3 flex-shrink-0" />
            Modifica — revoca conferma
          </button>
        </div>
      )}
    </div>
  );
}
