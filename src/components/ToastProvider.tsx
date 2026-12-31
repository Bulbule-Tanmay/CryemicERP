"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

interface ToastItem {
  id: number;
  message: string;
  tone: "default" | "error";
  undoLabel?: string;
  onUndo?: () => void | Promise<void>;
}

interface ToastContextValue {
  showToast: (
    message: string,
    opts?: { tone?: "default" | "error"; undoLabel?: string; onUndo?: () => void | Promise<void> }
  ) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      message: string,
      opts?: { tone?: "default" | "error"; undoLabel?: string; onUndo?: () => void | Promise<void> }
    ) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [
        ...prev,
        {
          id,
          message,
          tone: opts?.tone ?? "default",
          undoLabel: opts?.undoLabel,
          onUndo: opts?.onUndo,
        },
      ]);
      window.setTimeout(() => dismiss(id), opts?.onUndo ? 6000 : 3500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="no-print fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm shadow-md transition-all duration-200 ${
              t.tone === "error"
                ? "border-red-300 bg-[var(--danger-soft)] text-[var(--danger)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            }`}
          >
            <span>{t.message}</span>
            {t.onUndo ? (
              <button
                type="button"
                onClick={() => {
                  void t.onUndo?.();
                  dismiss(t.id);
                }}
                className="font-semibold text-[var(--accent)] hover:underline"
              >
                {t.undoLabel ?? "Undo"}
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
