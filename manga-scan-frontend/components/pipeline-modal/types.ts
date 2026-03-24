export type PhaseKey = "ocr" | "watermark" | "cleaning" | "translating" | "typesetting" | "done" | "idle";
export type PhaseStatus = "pending" | "active" | "done" | "error";

export interface PipelineUpdate {
  phase: string;
  progress: number;
  message: string;
}

export interface PhaseState {
  key: PhaseKey;
  status: PhaseStatus;
}
