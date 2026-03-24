// ─── Block ────────────────────────────────────────────────────────────────────

export interface TranslationBlock {
  id: number;
  panelId: number;
  readingOrder: number;
  originalText: string;
  cleanedText: string;
  /** Editable per-block translation */
  translatedText: string | null;
  textType: "dialogue" | "narration" | "thought" | string;
  needsReview: boolean;
}

// ─── Group ────────────────────────────────────────────────────────────────────

export interface TranslationGroup {
  id: number;
  panelId: number;
  pageNumber: number;
  sourceText: string;
  translatedText: string | null;
  needsReview: boolean;
  blocks: TranslationBlock[];
}

// ─── API response for POST build-groups ──────────────────────────────────────

export interface BuildGroupsResponse {
  groupsCreated: number;
  blocksAssigned: number;
  [key: string]: unknown;
}

// ─── PATCH payload ────────────────────────────────────────────────────────────

export interface PatchGroupPayload {
  id: number;
  sourceText: string;
  needsReview: boolean;
  blocks: {
    id: number;
    readingOrder: number;
    needsReview: boolean;
    cleanedText: string;
    translatedText: string | null;
  }[];
}
