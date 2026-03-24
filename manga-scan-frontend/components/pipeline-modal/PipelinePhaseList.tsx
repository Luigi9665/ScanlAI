import { ScanText, Stamp, Eraser, Languages, Type, CheckCircle2, Loader2 } from "lucide-react";
import { PhaseKey, PhaseStatus } from "./types";

export const PHASES = [
  {
    key: "ocr" as PhaseKey,
    label: "Rilevamento testi",
    sublabel: "Analisi IA dei balloon",
    icon: ScanText,
    color: "text-sky-400",
    glowColor: "rgba(56,189,248,0.35)",
  },
  {
    key: "watermark" as PhaseKey,
    label: "Ricerca loghi",
    sublabel: "Identificazione watermark",
    icon: Stamp,
    color: "text-violet-400",
    glowColor: "rgba(167,139,250,0.35)",
  },
  {
    key: "cleaning" as PhaseKey,
    label: "Pulizia immagini",
    sublabel: "Inpainting IA",
    icon: Eraser,
    color: "text-emerald-400",
    glowColor: "rgba(52,211,153,0.35)",
  },
  {
    key: "translating" as PhaseKey,
    label: "Traduzione DeepL",
    sublabel: "Traduzione automatica",
    icon: Languages,
    color: "text-amber-400",
    glowColor: "rgba(251,191,36,0.35)",
  },
  {
    key: "typesetting" as PhaseKey,
    label: "Typesetting finale",
    sublabel: "Rendering & compositing",
    icon: Type,
    color: "text-orange-400",
    glowColor: "rgba(249,115,22,0.35)",
  },
];

export const PHASE_ORDER: PhaseKey[] = ["ocr", "watermark", "cleaning", "translating", "typesetting", "done"];

export function PhaseRow({ phase, status, isCurrent }: { phase: (typeof PHASES)[number]; status: PhaseStatus; isCurrent: boolean }) {
  const Icon = phase.icon;

  const iconWrapClass = {
    pending: "bg-zinc-900 border-zinc-800 text-zinc-600",
    active: `bg-zinc-900 border-orange-500/50 ${phase.color}`,
    done: "bg-green-500/15 border-green-500/30 text-green-400",
    error: "bg-red-500/15 border-red-500/30 text-red-400",
  }[status];

  const labelClass = {
    pending: "text-zinc-600",
    active: "text-white",
    done: "text-green-400",
    error: "text-red-400",
  }[status];

  return (
    <div
      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300 ${isCurrent ? "bg-orange-500/8 border border-orange-500/20" : status === "done" ? "bg-green-500/5 border border-green-500/10" : "border border-transparent"}`}
    >
      <div
        className={`relative w-9 h-9 rounded-xl border flex items-center justify-center flex-shrink-0 transition-all duration-300 ${iconWrapClass}`}
        style={isCurrent ? { boxShadow: `0 0 14px ${phase.glowColor}` } : {}}
      >
        {status === "active" ? (
          <>
            <Icon className="w-4 h-4" />
            <div className="absolute inset-0 rounded-xl border-2 border-transparent border-t-orange-500/60 animate-spin" />
          </>
        ) : status === "done" ? (
          <CheckCircle2 className="w-4 h-4" />
        ) : (
          <Icon className="w-4 h-4" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-semibold leading-tight transition-colors duration-300 ${labelClass}`}>{phase.label}</p>
        <p className="text-xs text-zinc-600 mt-0.5 truncate">{phase.sublabel}</p>
      </div>
      <div className="flex-shrink-0">
        {status === "active" && <Loader2 className="w-4 h-4 text-orange-400 animate-spin" />}
        {status === "done" && <div className="w-2 h-2 rounded-full bg-green-500" />}
        {status === "pending" && <div className="w-2 h-2 rounded-full bg-zinc-800" />}
      </div>
    </div>
  );
}
