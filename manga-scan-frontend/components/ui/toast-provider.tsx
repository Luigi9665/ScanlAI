"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

type ToastVariant = "default" | "destructive";

export interface ToastOptions {
  id?: string;
  title?: string;
  description: string;
  variant?: ToastVariant;
  duration?: number; // ms
}

interface ToastContextValue {
  toast: (opts: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastOptions[]>([]);

  const toast = useCallback((opts: ToastOptions) => {
    const id = opts.id ?? Math.random().toString(36).slice(2);
    const duration = opts.duration ?? 3000;

    const toastObj = { ...opts, id };
    setToasts((prev) => [...prev, toastObj]);

    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <ToastViewport toasts={toasts} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside <ToastProvider />");
  }
  return ctx;
}

// ---- UI del toast in alto a destra, fuori dal layout ----
function ToastViewport({ toasts }: { toasts: ToastOptions[] }) {
  if (!toasts.length) return null;

  return (
    <div
      className="
        toast-viewport-root
        fixed
        top-4
        right-4
        z-[9999]
        flex
        flex-col
        gap-2
        w-[280px]
        md:w-[320px]
        pointer-events-none
      "
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={[
            "pointer-events-auto rounded-xl border px-4 py-3 text-sm shadow-2xl",
            "backdrop-blur-md transition-all duration-300",
            "translate-y-0 opacity-100",
            t.variant === "destructive" ? "border-red-500/60 bg-red-950/80 text-red-100" : "border-emerald-500/60 bg-emerald-950/80 text-emerald-50",
          ].join(" ")}
        >
          {t.title && <div className="font-bold mb-0.5 text-[14px]">{t.title}</div>}
          <div className="text-[13px] leading-snug opacity-90">{t.description}</div>
        </div>
      ))}
    </div>
  );
}
