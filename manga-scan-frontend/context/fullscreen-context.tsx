"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";

interface FullscreenContextValue {
  isFullscreen: boolean;
  toggleFullscreen: () => Promise<void>;
  exitFullscreen: () => Promise<void>;
}

const FullscreenContext = createContext<FullscreenContextValue>({
  isFullscreen: false,
  toggleFullscreen: async () => {},
  exitFullscreen: async () => {},
});

export function FullscreenProvider({ children }: { children: React.ReactNode }) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  }, []);

  const exitFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    }
  }, []);

  return <FullscreenContext.Provider value={{ isFullscreen, toggleFullscreen, exitFullscreen }}>{children}</FullscreenContext.Provider>;
}

export function useFullscreen() {
  return useContext(FullscreenContext);
}
