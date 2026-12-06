"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, Info, RotateCcw, X } from "lucide-react";

export type ToastVariant = "default" | "success" | "error" | "info";

export type ToastOptions = {
  message: string;
  variant?: ToastVariant;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
  onCommit?: () => void;
};

type ToastItem = {
  id: string;
  message: string;
  variant: ToastVariant;
  actionLabel?: string;
};

type ToastContextValue = {
  toast: (options: ToastOptions) => string;
  dismiss: (id: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );
  const actionsRef = useRef<Map<string, () => void>>(new Map());
  const commitsRef = useRef<Map<string, () => void>>(new Map());

  const clearEntry = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    actionsRef.current.delete(id);
    commitsRef.current.delete(id);
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const commitAndRemove = useCallback(
    (id: string) => {
      const onCommit = commitsRef.current.get(id);
      clearEntry(id);
      onCommit?.();
    },
    [clearEntry]
  );

  const handleAction = useCallback(
    (id: string) => {
      const onAction = actionsRef.current.get(id);
      clearEntry(id);
      onAction?.();
    },
    [clearEntry]
  );

  const dismiss = useCallback(
    (id: string) => {
      commitAndRemove(id);
    },
    [commitAndRemove]
  );

  const toast = useCallback(
    (options: ToastOptions): string => {
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const duration = options.duration ?? (options.action ? 4000 : 3200);

      if (options.action) {
        actionsRef.current.set(id, options.action.onClick);
      }
      if (options.onCommit) {
        commitsRef.current.set(id, options.onCommit);
      }

      setToasts((prev) => [
        ...prev.slice(-3),
        {
          id,
          message: options.message,
          variant: options.variant ?? "default",
          actionLabel: options.action?.label,
        },
      ]);

      if (duration > 0) {
        const timer = setTimeout(() => {
          commitAndRemove(id);
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [commitAndRemove]
  );

  useEffect(() => {
    const timers = timersRef.current;
    const commits = commitsRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
      // Flush pending commits if the provider unmounts unexpectedly
      for (const commit of commits.values()) {
        commit();
      }
      commits.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}

      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-4 bottom-24 left-4 z-50 flex flex-col gap-2.5 md:right-6 md:bottom-6 md:left-auto md:w-96"
      >
        {toasts.map((item) => {
          const variantClass =
            item.variant === "success"
              ? "bg-[#4ADE80] text-[#121212]"
              : item.variant === "error"
                ? "bg-[#FF6B6B] text-[#121212]"
                : item.variant === "info"
                  ? "bg-[#FFDE59] text-[#121212]"
                  : "bg-white text-[#121212]";

          return (
            <div
              key={item.id}
              role={item.variant === "error" ? "alert" : "status"}
              className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg border-2 border-[#121212] px-3.5 py-3 shadow-[4px_4px_0px_0px_#121212] ${variantClass}`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {item.variant === "success" ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0"
                    strokeWidth={2.5}
                  />
                ) : item.variant === "error" ? (
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2.5} />
                ) : (
                  <Info className="h-4 w-4 shrink-0" strokeWidth={2.5} />
                )}
                <p className="text-xs font-extrabold leading-snug sm:text-sm">
                  {item.message}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {item.actionLabel ? (
                  <button
                    type="button"
                    onClick={() => handleAction(item.id)}
                    className="inline-flex items-center gap-1 rounded-md border-2 border-[#121212] bg-[#FFDE59] px-2.5 py-1 text-xs font-extrabold text-[#121212] hover:bg-[#ffd633] active:translate-y-px"
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={2.5} />
                    {item.actionLabel}
                  </button>
                ) : null}

                <button
                  type="button"
                  aria-label="Tutup notifikasi"
                  onClick={() => commitAndRemove(item.id)}
                  className="flex h-7 w-7 items-center justify-center rounded-md border-2 border-transparent hover:border-[#121212] hover:bg-black/5"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
