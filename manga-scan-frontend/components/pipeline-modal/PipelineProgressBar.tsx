import { useEffect, useState } from "react";

export function ProgressBar({ value }: { value: number }) {
  const isDone = value >= 100;
  return (
    <div className="relative w-full h-3 rounded-full overflow-hidden bg-zinc-800/80">
      <div
        className="absolute inset-0 opacity-30"
        style={{
          background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.04) 50%, transparent 100%)",
          backgroundSize: "200% 100%",
          animation: "shimmer 2s linear infinite",
        }}
      />
      <div
        className="absolute left-0 top-0 h-full rounded-full transition-all duration-700 ease-out"
        style={{
          width: `${Math.min(value, 100)}%`,
          background: isDone ? "linear-gradient(90deg, #22c55e, #4ade80)" : "linear-gradient(90deg, #ea580c, #f97316, #fb923c)",
          boxShadow: isDone ? "0 0 12px rgba(34,197,94,0.6), 0 0 30px rgba(34,197,94,0.2)" : "0 0 12px rgba(249,115,22,0.7), 0 0 30px rgba(249,115,22,0.25)",
        }}
      />
      {!isDone && value > 2 && (
        <div
          className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-orange-300 transition-all duration-700 ease-out"
          style={{
            left: `calc(${Math.min(value, 100)}% - 5px)`,
            boxShadow: "0 0 8px rgba(253,186,116,0.9)",
            animation: "pulse-dot 1.2s ease-in-out infinite",
          }}
        />
      )}
    </div>
  );
}

export function LiveMessage({ message }: { message: string }) {
  const [displayed, setDisplayed] = useState(message);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (message === displayed) return;

    // Inseriamo il primo state in un micro-task per evitare l'errore ESLint
    // sui render a cascata sincroni all'interno di useEffect.
    const t1 = setTimeout(() => setVisible(false), 0);

    const t2 = setTimeout(() => {
      setDisplayed(message);
      setVisible(true);
    }, 220);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [message, displayed]);

  return (
    <p
      className="text-xs text-zinc-500 text-center transition-all duration-200 min-h-[1rem] truncate px-2"
      style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(4px)" }}
    >
      {displayed}
    </p>
  );
}
