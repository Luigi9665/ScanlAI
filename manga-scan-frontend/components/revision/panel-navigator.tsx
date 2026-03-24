"use client";

import { CheckCircle2, Plus, Minus, ArrowDownToLine, ChevronLeft, ChevronRight } from "lucide-react";
import { toImageUrl } from "@/lib/image";
import { useRef, useEffect, useState, useCallback, forwardRef, useImperativeHandle } from "react";
import { Rnd } from "react-rnd";
import type { WatermarkState } from "./watermark-editor";
import type { RevisionPhase } from "@/components/revision/revision-header";

/** Esposto via ref per permettere alla TextPhase di fare scroll verso un balloon. */
export interface PanelNavigatorHandle {
  scrollToBlock: (x1: number, y1: number, x2: number, y2: number) => void;
}

interface PanelNavigatorProps {
  pageNumber: number;
  imagePath: string;
  currentIndex: number;
  totalPanels: number;
  showConfirmedBadge?: boolean;
  onPrev: () => void;
  onNext: () => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  phase: RevisionPhase;
  watermark?: WatermarkState;
  onWatermarkChange?: (panelId: number, field: keyof Omit<WatermarkState, "panelId" | "isConfirmed">, value: number) => void;
}

interface ImageMetrics {
  naturalWidth: number;
  naturalHeight: number;
  renderedWidth: number;
  renderedHeight: number;
}

const DEFAULT_WATERMARK_WIDTH = 250;
const DEFAULT_WATERMARK_HEIGHT = 45;
const DEFAULT_CREDITS_WIDTH = 836;
const DEFAULT_CREDITS_HEIGHT = 783;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

export const PanelNavigator = forwardRef<PanelNavigatorHandle, PanelNavigatorProps>(function PanelNavigator({
  pageNumber,
  imagePath,
  currentIndex,
  totalPanels,
  showConfirmedBadge = false,
  onPrev,
  onNext,
  zoom,
  onZoomChange,
  phase,
  watermark,
  onWatermarkChange,
}: PanelNavigatorProps, ref) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const [imageMetrics, setImageMetrics] = useState<ImageMetrics>({
    naturalWidth: 0,
    naturalHeight: 0,
    renderedWidth: 0,
    renderedHeight: 0,
  });

  const hasBoxGeometry = watermark !== undefined && watermark.x !== null && watermark.y !== null && watermark.width !== null && watermark.height !== null;

  const isBoxPhase = phase === "watermark" || phase === "credits";

  const updateImageMetrics = useCallback(() => {
    const img = imageRef.current;
    if (!img) return;
    const rect = img.getBoundingClientRect();
    setImageMetrics({
      naturalWidth: img.naturalWidth || 0,
      naturalHeight: img.naturalHeight || 0,
      renderedWidth: rect.width || 0,
      renderedHeight: rect.height || 0,
    });
  }, []);

  useEffect(() => {
    if (scrollRef.current && phase === "text") {
      scrollRef.current.scrollTop = 0;
      scrollRef.current.scrollLeft = 0;
    }
  }, [currentIndex, phase]);

  useEffect(() => {
    const img = imageRef.current;
    if (!img) return;

    const handleLoad = () => requestAnimationFrame(updateImageMetrics);
    img.addEventListener("load", handleLoad);

    const ro = new ResizeObserver(() => updateImageMetrics());
    ro.observe(img);
    window.addEventListener("resize", updateImageMetrics);
    requestAnimationFrame(updateImageMetrics);

    return () => {
      img.removeEventListener("load", handleLoad);
      ro.disconnect();
      window.removeEventListener("resize", updateImageMetrics);
    };
  }, [updateImageMetrics, imagePath, zoom]);

  const scaleX = imageMetrics.naturalWidth > 0 ? imageMetrics.renderedWidth / imageMetrics.naturalWidth : zoom;
  const scaleY = imageMetrics.naturalHeight > 0 ? imageMetrics.renderedHeight / imageMetrics.naturalHeight : zoom;

  const handleZoomIn = () => onZoomChange(Math.min(zoom + 0.25, 3));
  const handleZoomOut = () => onZoomChange(Math.max(zoom - 0.25, 0.25));
  const imageWidth = `${zoom * 100}%`;

  const scrollToWatermark = () => {
    if (!scrollRef.current || !watermark || watermark.y === null) return;
    const scaledY = watermark.y * scaleY;
    scrollRef.current.scrollTo({ top: Math.max(0, scaledY - 100), behavior: "smooth" });
  };

  // Espone scrollToBlock ai componenti parent tramite ref
  useImperativeHandle(ref, () => ({
    scrollToBlock(x1: number, y1: number, x2: number, y2: number) {
      if (!scrollRef.current) return;
      const centerY = ((y1 + y2) / 2) * scaleY;
      const viewportH = scrollRef.current.clientHeight;
      scrollRef.current.scrollTo({
        top: Math.max(0, centerY - viewportH / 2),
        behavior: "smooth",
      });
    },
  }), [scaleY]);

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((phase !== "watermark" && phase !== "credits") || !watermark || watermark.isConfirmed || !onWatermarkChange) return;

    const img = imageRef.current;
    if (!img) return;
    const rect = img.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const localX = clamp(e.clientX - rect.left, 0, rect.width);
    const localY = clamp(e.clientY - rect.top, 0, rect.height);

    const naturalWidth = imageMetrics.naturalWidth || Math.round(rect.width / Math.max(scaleX, 0.0001));
    const naturalHeight = imageMetrics.naturalHeight || Math.round(rect.height / Math.max(scaleY, 0.0001));

    const realX = Math.round(localX / Math.max(scaleX, 0.0001));
    const realY = Math.round(localY / Math.max(scaleY, 0.0001));

    const w = phase === "credits" ? (watermark.width ?? DEFAULT_CREDITS_WIDTH) : (watermark.width ?? DEFAULT_WATERMARK_WIDTH);
    const h = phase === "credits" ? (watermark.height ?? DEFAULT_CREDITS_HEIGHT) : (watermark.height ?? DEFAULT_WATERMARK_HEIGHT);

    const maxX = Math.max(0, naturalWidth - w);
    const maxY = Math.max(0, naturalHeight - h);

    const newX = clamp(Math.round(realX - w / 2), 0, maxX);
    const newY = clamp(Math.round(realY - h / 2), 0, maxY);

    onWatermarkChange(watermark.panelId, "width", w);
    onWatermarkChange(watermark.panelId, "height", h);
    onWatermarkChange(watermark.panelId, "x", newX);
    onWatermarkChange(watermark.panelId, "y", newY);
  };

  const displayedX = hasBoxGeometry ? Math.round(watermark.x! * scaleX) : 0;
  const displayedY = hasBoxGeometry ? Math.round(watermark.y! * scaleY) : 0;
  const displayedWidth = hasBoxGeometry ? Math.round(watermark.width! * scaleX) : 0;
  const displayedHeight = hasBoxGeometry ? Math.round(watermark.height! * scaleY) : 0;

  return (
    <div className="flex flex-col gap-3 min-w-0">
      {/* ── Toolbar ── */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Page info */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-sm font-black text-white">Pag. {pageNumber}</span>
          <span className="text-xs font-semibold text-zinc-500 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-lg tabular-nums">
            {currentIndex + 1}/{totalPanels}
          </span>
          {showConfirmedBadge && (
            <span className="inline-flex items-center gap-1 text-xs text-green-400 border border-green-800/50 bg-green-950/40 rounded-full px-2 py-0.5 font-semibold flex-shrink-0">
              <CheckCircle2 className="h-3 w-3 flex-shrink-0" />
              <span className="hidden sm:inline">Confermato</span>
            </span>
          )}
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Scroll-to-watermark */}
        {isBoxPhase && watermark?.y !== null && (
          <button
            type="button"
            onClick={scrollToWatermark}
            title={phase === "credits" ? "Scorri fino al poster" : "Scorri fino al logo"}
            aria-label={phase === "credits" ? "Vai al poster" : "Vai al logo"}
            className="flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-orange-400 border border-orange-500/30 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 transition-all duration-200 flex-shrink-0"
          >
            <ArrowDownToLine className="h-3.5 w-3.5 flex-shrink-0" />
            <span className="hidden sm:inline">{phase === "credits" ? "Vai al Poster" : "Vai al Logo"}</span>
          </button>
        )}

        {/* Zoom controls */}
        <div className="flex items-center gap-0.5 border border-zinc-800 rounded-xl bg-zinc-900/80 px-1 py-1 flex-shrink-0">
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={zoom <= 0.25}
            title="Zoom out"
            aria-label="Riduci zoom"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="text-xs font-bold text-white min-w-[42px] text-center tabular-nums select-none">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={zoom >= 3}
            title="Zoom in"
            aria-label="Aumenta zoom"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Prev / Next */}
        <div className="flex gap-1.5 flex-shrink-0">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={onPrev}
            title="Pannello precedente"
            aria-label="Pannello precedente"
            className="w-9 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={currentIndex === totalPanels - 1}
            onClick={onNext}
            title="Pannello successivo"
            aria-label="Pannello successivo"
            className="w-9 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ── Image viewport ── */}
      <div
        ref={scrollRef}
        className="rounded-2xl border border-zinc-800/50 overflow-auto bg-[#0a0a0a] shadow-[0_0_60px_rgba(0,0,0,0.8)] relative flex justify-center"
        style={{
          height: "80vh",
          scrollbarWidth: "thin",
          scrollbarColor: "#f97316 #0a0a0a",
        }}
      >
        <div className="relative origin-top transition-all duration-150" style={{ width: imageWidth, height: "max-content" }}>
          <img
            ref={imageRef}
            src={toImageUrl(imagePath)}
            alt={`Pagina ${pageNumber}`}
            className="w-full h-auto block select-none pointer-events-none"
            draggable={false}
            onLoad={updateImageMetrics}
          />

          {/* Click overlay for watermark placement */}
          {isBoxPhase && watermark && !watermark.isConfirmed && (
            <div className="absolute inset-0 z-0 cursor-crosshair" onClick={handleImageClick} title="Clicca per posizionare il box" />
          )}

          {/* Draggable/resizable active box */}
          {isBoxPhase && watermark && !watermark.isConfirmed && onWatermarkChange && hasBoxGeometry && (
            <Rnd
              bounds="parent"
              enableUserSelectHack={false}
              enableResizing={phase !== "credits"}
              position={{ x: displayedX, y: displayedY }}
              size={{ width: displayedWidth, height: displayedHeight }}
              onDragStop={(e, d) => {
                const realWidth = watermark.width!;
                const realHeight = watermark.height!;
                const newX = Math.round(d.x / Math.max(scaleX, 0.0001));
                const newY = Math.round(d.y / Math.max(scaleY, 0.0001));
                const maxX = imageMetrics.naturalWidth > 0 ? Math.max(0, imageMetrics.naturalWidth - realWidth) : newX;
                const maxY = imageMetrics.naturalHeight > 0 ? Math.max(0, imageMetrics.naturalHeight - realHeight) : newY;
                onWatermarkChange(watermark.panelId, "x", clamp(newX, 0, maxX));
                onWatermarkChange(watermark.panelId, "y", clamp(newY, 0, maxY));
              }}
              onResizeStop={(e, direction, ref, delta, position) => {
                if (phase === "credits") return;
                const nextWidth = Math.max(1, Math.round(ref.offsetWidth / Math.max(scaleX, 0.0001)));
                const nextHeight = Math.max(1, Math.round(ref.offsetHeight / Math.max(scaleY, 0.0001)));
                const nextX = Math.round(position.x / Math.max(scaleX, 0.0001));
                const nextY = Math.round(position.y / Math.max(scaleY, 0.0001));
                const maxX = imageMetrics.naturalWidth > 0 ? Math.max(0, imageMetrics.naturalWidth - nextWidth) : nextX;
                const maxY = imageMetrics.naturalHeight > 0 ? Math.max(0, imageMetrics.naturalHeight - nextHeight) : nextY;
                onWatermarkChange(watermark.panelId, "width", nextWidth);
                onWatermarkChange(watermark.panelId, "height", nextHeight);
                onWatermarkChange(watermark.panelId, "x", clamp(nextX, 0, maxX));
                onWatermarkChange(watermark.panelId, "y", clamp(nextY, 0, maxY));
              }}
              className="border-[3px] border-red-500 bg-red-500/20 shadow-[0_0_15px_rgba(239,68,68,0.8)] cursor-move z-10"
              resizeHandleClasses={
                phase !== "credits"
                  ? {
                      bottomRight: "bg-white border-2 border-black w-4 h-4 rounded-full -right-2 -bottom-2 absolute z-20",
                      bottomLeft: "bg-white border-2 border-black w-4 h-4 rounded-full -left-2 -bottom-2 absolute z-20",
                      topRight: "bg-white border-2 border-black w-4 h-4 rounded-full -right-2 -top-2 absolute z-20",
                      topLeft: "bg-white border-2 border-black w-4 h-4 rounded-full -left-2 -top-2 absolute z-20",
                    }
                  : {}
              }
            >
              <div className="absolute -top-7 left-0 bg-red-600 text-white text-xs font-bold px-2.5 py-0.5 rounded shadow whitespace-nowrap">
                {phase === "credits" ? "POSTER DA COPRIRE (Fisso 836×783)" : "LOGO DA COPRIRE"}
              </div>
            </Rnd>
          )}

          {/* Confirmed static box */}
          {isBoxPhase && watermark && watermark.isConfirmed && hasBoxGeometry && (
            <div
              className="absolute border-2 border-green-500 bg-green-500/25 z-10"
              style={{
                left: displayedX,
                top: displayedY,
                width: displayedWidth,
                height: displayedHeight,
              }}
            >
              <div className="absolute -top-6 left-0 bg-green-600 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow whitespace-nowrap">
                CONFERMATO
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
