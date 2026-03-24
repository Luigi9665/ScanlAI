import { useState, useEffect, useRef, useCallback } from "react";
import { HubConnectionBuilder, HubConnection, HubConnectionState, HttpTransportType } from "@microsoft/signalr";
import { PhaseKey, PipelineUpdate } from "./types";

export function normalisePhase(raw: string): PhaseKey {
  const lower = raw.toLowerCase().trim();
  if (lower.includes("ocr") || lower.includes("testo") || lower.includes("text")) return "ocr";
  if (lower.includes("water") || lower.includes("logo") || lower.includes("stamp")) return "watermark";
  if (lower.includes("clean") || lower.includes("puliz")) return "cleaning";
  if (lower.includes("translat") || lower.includes("traduz") || lower.includes("deepl")) return "translating";
  if (lower.includes("typeset") || lower.includes("render") || lower.includes("compos")) return "typesetting";
  if (lower.includes("done") || lower.includes("complet")) return "done";
  return "idle";
}

export function usePipelineSignalR(chapterId: number, isOpen: boolean, onComplete?: () => void) {
  const connectionRef = useRef<HubConnection | null>(null);
  const [connStatus, setConnStatus] = useState<"connecting" | "connected" | "disconnected" | "error">("connecting");

  const [progress, setProgress] = useState(0);
  const [liveMessage, setLiveMessage] = useState("Inizializzazione connessione...");
  const [currentPhase, setCurrentPhase] = useState<PhaseKey>("idle");
  const [isDone, setIsDone] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handlePipelineUpdate = useCallback(
    (data: PipelineUpdate) => {
      const phase = normalisePhase(data.phase);
      setCurrentPhase(phase);
      setLiveMessage(data.message || "");

      // FIX: Aggiorniamo la barra SOLO se il progresso è >= 0
      // (Il backend usa valori negativi per dire "aggiorna solo il testo")
      if (data.progress >= 0) {
        setProgress(Math.min(data.progress, 100));
      }

      if (phase === "done" || data.phase === "done") {
        setIsDone(true);
        setProgress(100);
        setCurrentPhase("done");
        onComplete?.();
      }
    },
    [onComplete],
  );

  const handleTranslationProgress = useCallback((message: string) => {
    setCurrentPhase("translating");
    setLiveMessage(message || "Traduzione in corso...");
    setProgress((prev) => (prev >= 79 ? prev : Math.min(prev + 2, 79)));
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    let baseUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "";

    baseUrl = baseUrl.replace(/\/api$/, "");

    const hubUrl = `${baseUrl}/hubs/pipeline`;

    const connect = async () => {
      setConnStatus("connecting");
      setProgress(0);
      setLiveMessage("Connessione al server...");
      setIsDone(false);
      setHasError(false);
      setErrorMessage(null);
      setCurrentPhase("idle");

      const hub = new HubConnectionBuilder()
        .withUrl(hubUrl, {
          accessTokenFactory: () => localStorage.getItem("accessToken") || "",
        })
        .withAutomaticReconnect([0, 2000, 5000, 10000])
        .build();

      hub.onreconnecting(() => {
        if (!isMounted) return;
        setConnStatus("connecting");
        setLiveMessage("Riconnessione in corso...");
      });

      hub.onreconnected(() => {
        if (!isMounted) return;
        setConnStatus("connected");
        setLiveMessage("Riconnesso.");
      });

      hub.onclose((err) => {
        if (!isMounted) return;
        setConnStatus(err ? "error" : "disconnected");
        if (err) {
          setHasError(true);
          setErrorMessage("Connessione persa. Ricarica la pagina.");
        }
      });

      hub.on("ReceivePipelineUpdate", handlePipelineUpdate);
      hub.on("ReceiveTranslationProgress", handleTranslationProgress);

      try {
        await hub.start();
        if (!isMounted) return;
        setConnStatus("connected");
        connectionRef.current = hub;

        try {
          await hub.invoke("JoinChapterGroup", chapterId);
        } catch {}
        setLiveMessage("In attesa degli aggiornamenti...");
      } catch (err) {
        if (!isMounted) return;
        console.error("[PipelineHub] Connection failed:", err);
        setConnStatus("error");
        setHasError(true);
        setErrorMessage("Impossibile connettersi al server. Verifica la connessione.");
      }
    };

    connect();

    return () => {
      isMounted = false;
      const hub = connectionRef.current;
      if (hub && hub.state !== HubConnectionState.Disconnected) {
        hub.stop().catch(() => {});
      }
      connectionRef.current = null;
    };
  }, [isOpen, chapterId, handlePipelineUpdate, handleTranslationProgress]);

  return { connStatus, progress, liveMessage, currentPhase, isDone, hasError, errorMessage };
}
