// ================== ENUMS ==================

export enum ChapterStatus {
  Uploaded = 0,
  OcrProcessing = 1,
  PendingRevision = 2,
  Cleaning = 3,
  ReadyForTypeset = 4,
  Typesetting = 5,
  Published = 6,
}

export enum SeriesStatus {
  Ongoing = 0,
  Completed = 1,
  Paused = 2,
  Dropped = 3,
}

export enum WatermarkSource {
  None = 0,
  AutoDetected = 1,
  Manual = 2,
}

// ================== SUPPORT TYPES ==================

export interface Author {
  id: number;
  name: string;
}

export interface Artist {
  id: number;
  name: string;
}

export interface Studio {
  id: number;
  name: string;
}

export interface Genre {
  id: number;
  name: string;
}

export interface GlossaryTerm {
  id: number;
  term: string;
  definition: string;
}

export interface TextBlock {
  id: number;
  originalText: string;
  translatedText?: string | null;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  textType: string;
  hexColor: string;
  isItalic: boolean;
}

// ================== ENTITÀ PRINCIPALI ==================

export interface Series {
  id: number;
  title: string;
  authorId?: number | null;
  author?: Author | null;
  artistId?: number | null;
  artist?: Artist | null;
  studioId?: number | null;
  studio?: Studio | null;
  description: string;
  status: SeriesStatus;
  isDeleted: boolean;
  coverImagePath: string;
  createdAt: string;

  chapters?: Chapter[];
  glossaryTerms?: GlossaryTerm[];
  genres?: Genre[];
}

export interface Chapter {
  id: number;
  seriesId: number;
  series?: Series;
  chapterNumber: number;
  status: ChapterStatus;
  isDeleted: boolean;
  createdAt: string;
  seriesTitle?: string; // per i DTO appiattiti

  panels?: Panel[];
}

export interface Panel {
  id: number;
  chapterId: number;
  chapter?: Chapter;
  pageNumber: number;

  originalImagePath?: string | null;
  cleanedImagePath?: string | null;
  translatedImagePath?: string | null;
  uploadedAt: string;

  watermarkX?: number | null;
  watermarkY?: number | null;
  watermarkWidth?: number | null;
  watermarkHeight?: number | null;
  watermarkSource: WatermarkSource;

  textBlocks?: TextBlock[];
}

export interface SeriesResponse {
  id: number;
  title: string;
  description: string;
  status: SeriesStatus; // enum già definito
  coverImagePath: string;
  createdAt: string;
  totalChapters: number;
  authorId?: number | null;
  authorName?: string | null;
  artistId?: number | null;
  artistName?: string | null;
  studioId?: number | null;
  studioName?: string | null;
  genres: string[];
}

export type TextKind = "dialogue" | "thought" | "narration";

export interface ChapterTextBlockDto {
  id: number;
  originalText: string;
  translatedText?: string | null;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  textType: TextKind;
  hexColor: string;
  gradientStartHex?: string | null;
  gradientEndHex?: string | null;
  isItalic: boolean;
  isBold: boolean;
  hasOutline: boolean;
  needsReview: boolean;
}

export interface TextBlockDto {
  id: number;
  originalText: string;
  translatedText: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  textType: TextKind;
  hexColor: string;
  gradientStartHex?: string | null;
  gradientEndHex?: string | null;
  isItalic: boolean;
  isBold: boolean;
  hasOutline: boolean;
  needsReview: boolean;
}

export interface ChapterPanelWithTextDto {
  panelId: number;
  pageNumber: number;
  originalImagePath: string;
  seriesId: number;

  watermarkX: number | null;
  watermarkY: number | null;
  watermarkWidth: number | null;
  watermarkHeight: number | null;
  watermarkSource: number | null; // 0=None, 1=AutoDetected, 2=Manual
  isWatermarkConfirmed: boolean;

  // NUOVI CAMPI CREDITI
  creditsX: number | null;
  creditsY: number | null;
  creditsWidth: number | null;
  creditsHeight: number | null;
  isCreditsConfirmed: boolean;

  textBlocks: TextBlockDto[];
}

export interface GlossaryTermDto {
  id: number;
  englishTerm: string;
  italianTranslation: string;
  seriesId: number;
  addedAt: string;
}

export interface CreateGlossaryTermRequest {
  englishTerm: string;
  italianTranslation: string;
  seriesId: number;
}

export interface LoginUserDto {
  email: string;
  password: string;
}

export interface RegisterUserDto {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  password: string;
  confirmPassword: string;
  userName: string;
}

export interface AuthResponseDto {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

export interface ChapterItem {
  id: number;
  chapterNumber: number;
  status: ChapterStatus;
  createdAt: string;
  totalPanels: number;
}

export interface SeriesWithChapters extends SeriesResponse {
  chapters?: ChapterItem[];
}

// ================== MANGAFIRE ==================

export interface MangaFireSeriesDto {
  mangaFireId: string;
  title: string;
  originalTitle?: string | null;
  coverUrl?: string | null;
  status?: string | null;
  year?: number | null;
  genres: string[];
  seriesUrl: string;
}

export interface MangaFireChapterDto {
  mangaFireChapterId: string;
  chapterNumber?: string | null;
  title?: string | null;
  language: string;
  publishedAt?: string | null;
  chapterUrl: string;
  pageCount?: number | null;
}

export interface MangaFirePanelDto {
  index: number;
  filename: string;
  localPath: string;
  width: number;
  height: number;
  fileSizeBytes: number;
}

export interface MangaFireDownloadResultDto {
  success: boolean;
  chapterId: string;
  panelsDownloaded: number;
  panels: MangaFirePanelDto[];
  errors: string[];
}

export interface RawsFolderDto {
  name: string;
  fileCount: number;
}
