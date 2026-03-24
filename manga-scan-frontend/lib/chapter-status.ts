export type ChapterStatus = "Uploaded" | "OcrProcessing" | "PendingRevision" | "Cleaning" | "ReadyForTypeset" | "Typesetting" | "Published";

export const STATUS_LABELS: Record<ChapterStatus, string> = {
  Uploaded: "Caricato",
  OcrProcessing: "OCR in corso",
  PendingRevision: "In revisione",
  Cleaning: "Cleaning",
  ReadyForTypeset: "Pronto typeset",
  Typesetting: "Typesetting",
  Published: "Pubblicato",
};

export const STATUS_STYLES: Record<ChapterStatus, string> = {
  Uploaded: "bg-sky-950/60 text-sky-300 border border-sky-800/60",
  OcrProcessing: "bg-violet-950/60 text-violet-300 border border-violet-800/60",
  PendingRevision: "bg-orange-950/60 text-orange-300 border border-orange-700/60",
  Cleaning: "bg-yellow-950/60 text-yellow-300 border border-yellow-800/60",
  ReadyForTypeset: "bg-amber-950/60 text-amber-300 border border-amber-700/60",
  Typesetting: "bg-indigo-950/60 text-indigo-300 border border-indigo-800/60",
  Published: "bg-emerald-950/60 text-emerald-300 border border-emerald-800/60",
};

export const STATUS_ORDER: ChapterStatus[] = ["Uploaded", "OcrProcessing", "PendingRevision", "Cleaning", "ReadyForTypeset", "Typesetting", "Published"];

export const REGRESSION_TARGETS: ChapterStatus[] = ["Uploaded", "PendingRevision", "ReadyForTypeset"];

export enum ChapterStatusEnum {
  Uploaded = 0,
  OcrProcessing = 1,
  PendingRevision = 2,
  Cleaning = 3,
  ReadyForTypeset = 4,
  Typesetting = 5,
  Published = 6,
}

export function getAllowedRegressions(current: ChapterStatus): ChapterStatus[] {
  const currentIdx = STATUS_ORDER.indexOf(current);
  return REGRESSION_TARGETS.filter((s) => STATUS_ORDER.indexOf(s) < currentIdx);
}

export function extractErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === "object" && error !== null && "response" in error) {
    const err = error as { response?: { data?: { message?: string } } };
    return err.response?.data?.message ?? fallback;
  }
  return fallback;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
