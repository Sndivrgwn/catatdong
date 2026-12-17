"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CloudOff,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  generateClientUuid,
  readOutbox,
  writeOutbox,
} from "@/lib/optimistic/storage";
import type {
  MutationPayload,
  OutboxMutation,
  SyncResponse,
} from "@/lib/optimistic/types";
import { useToast } from "@/components/ui/toast-provider";

type DeferredCommit = {
  key: string;
  payload: MutationPayload;
};

type OptimisticContextValue = {
  workspaceId: string | null;
  mutations: OutboxMutation[];
  pendingCount: number;
  failedCount: number;
  isSyncing: boolean;
  isOnline: boolean;
  enqueue: (payload: MutationPayload) => string;
  registerDeferredCommit: (key: string, payload: MutationPayload) => void;
  cancelDeferredCommit: (key: string) => void;
  retryFailed: () => void;
  discardFailed: () => void;
  flushNow: () => Promise<void>;
};

const OptimisticContext = createContext<OptimisticContextValue | null>(null);

const MAX_AUTO_RETRIES = 4;

export function OptimisticProvider({
  workspaceId,
  children,
}: {
  workspaceId: string | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [mutations, setMutations] = useState<OutboxMutation[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  const mutationsRef = useRef<OutboxMutation[]>([]);
  const syncingRef = useRef(false);
  const flushNowRef = useRef<() => Promise<void>>(async () => {});
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deferredCommitsRef = useRef<Map<string, DeferredCommit>>(new Map());

  const persistAndSet = useCallback(
    (next: OutboxMutation[]) => {
      mutationsRef.current = next;
      setMutations(next);
      if (workspaceId) {
        writeOutbox(workspaceId, next);
      }
    },
    [workspaceId]
  );

  const scheduleServerRefresh = useCallback(() => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = setTimeout(() => {
      router.refresh();
    }, 180);
  }, [router]);

  const flushNow = useCallback(async () => {
    if (!workspaceId) return;
    if (syncingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOnline(false);
      return;
    }

    const batch = mutationsRef.current.filter((m) => m.status === "pending");
    if (batch.length === 0) return;

    syncingRef.current = true;
    setIsSyncing(true);

    const batchIds = new Set(batch.map((m) => m.mutationId));
    persistAndSet(
      mutationsRef.current.map((m) =>
        batchIds.has(m.mutationId) ? { ...m, status: "syncing" } : m
      )
    );

    try {
      const response = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        keepalive: true,
        body: JSON.stringify({ mutations: batch }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = (await response.json()) as SyncResponse;
      const resultMap = new Map(
        (data.results ?? []).map((r) => [r.mutationId, r])
      );

      let anySucceeded = false;
      const fatalErrors: string[] = [];

      const nextList: OutboxMutation[] = [];
      for (const item of mutationsRef.current) {
        if (!batchIds.has(item.mutationId)) {
          nextList.push(item);
          continue;
        }
        const res = resultMap.get(item.mutationId);
        if (res?.ok) {
          anySucceeded = true;
          continue; // Remove committed mutation from outbox
        }

        const nextRetries = item.retries + 1;
        const isFatal = Boolean(res?.fatal) || nextRetries >= MAX_AUTO_RETRIES;
        if (res?.fatal && res.error) {
          fatalErrors.push(res.error);
        }

        nextList.push({
          ...item,
          status: isFatal ? "failed" : "pending",
          retries: nextRetries,
          lastError: res?.error ?? "Gagal menyinkronkan perubahan.",
        });
      }

      persistAndSet(nextList);

      if (fatalErrors.length > 0) {
        toast({
          message: fatalErrors[0],
          variant: "error",
        });
      }

      if (anySucceeded) {
        scheduleServerRefresh();
      }

      // If more pending items arrived while syncing, flush again shortly
      const remainingPending = nextList.filter((m) => m.status === "pending");
      if (remainingPending.length > 0) {
        const maxRetries = Math.max(...remainingPending.map((m) => m.retries));
        const delayMs =
          maxRetries === 0 ? 50 : Math.min(8000, 700 * 2 ** (maxRetries - 1));
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
        retryTimerRef.current = setTimeout(() => {
          void flushNowRef.current();
        }, delayMs);
      }
    } catch {
      // Network error or aborted — keep items safely in localStorage as pending
      const nextList = mutationsRef.current.map((item) => {
        if (!batchIds.has(item.mutationId)) return item;
        const nextRetries = item.retries + 1;
        const offline =
          typeof navigator !== "undefined" && !navigator.onLine;
        return {
          ...item,
          status:
            !offline && nextRetries >= MAX_AUTO_RETRIES
              ? ("failed" as const)
              : ("pending" as const),
          retries: offline ? item.retries : nextRetries,
          lastError: offline
            ? "Offline — menunggu koneksi internet."
            : "Koneksi terputus saat menyimpan.",
        };
      });
      persistAndSet(nextList);

      if (typeof navigator === "undefined" || navigator.onLine) {
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
        retryTimerRef.current = setTimeout(() => {
          void flushNowRef.current();
        }, 2500);
      }
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
    }
  }, [workspaceId, persistAndSet, scheduleServerRefresh, toast]);

  useEffect(() => {
    flushNowRef.current = flushNow;
  }, [flushNow]);

  // Load persisted outbox on mount / workspace change and sync immediately
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (!workspaceId) {
        mutationsRef.current = [];
        setMutations([]);
        return;
      }

      setIsOnline(typeof navigator === "undefined" ? true : navigator.onLine);
      const saved = readOutbox(workspaceId);
      mutationsRef.current = saved;
      setMutations(saved);

      if (saved.some((m) => m.status === "pending")) {
        void flushNowRef.current();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  // Network & tab-exit durability hooks (pagehide + visibilitychange + sendBeacon)
  useEffect(() => {
    if (!workspaceId) return;

    const flushViaBeacon = () => {
      // Promote any deferred undo commits (e.g. user deleted a tx & closed tab within 4s)
      if (deferredCommitsRef.current.size > 0) {
        const promoted: OutboxMutation[] = [];
        for (const deferred of deferredCommitsRef.current.values()) {
          promoted.push({
            mutationId: generateClientUuid(),
            workspaceId,
            createdAt: Date.now(),
            status: "pending",
            retries: 0,
            payload: deferred.payload,
          });
        }
        deferredCommitsRef.current.clear();
        const combined = [...mutationsRef.current, ...promoted];
        mutationsRef.current = combined;
        writeOutbox(workspaceId, combined);
      }

      const unsent = mutationsRef.current.filter(
        (m) => m.status === "pending" || m.status === "syncing"
      );
      if (unsent.length === 0) return;

      // Write back as pending so if sendBeacon fails (e.g., offline), next load retries safely
      writeOutbox(
        workspaceId,
        mutationsRef.current.map((m) =>
          m.status === "syncing" ? { ...m, status: "pending" } : m
        )
      );

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.sendBeacon === "function" &&
        navigator.onLine
      ) {
        try {
          const blob = new Blob(
            [JSON.stringify({ mutations: unsent })],
            { type: "application/json" }
          );
          navigator.sendBeacon("/api/sync", blob);
        } catch {
          // localStorage still holds the items for guaranteed retry on next open
        }
      }
    };

    const handleOnline = () => {
      setIsOnline(true);
      void flushNow();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushViaBeacon();
      } else if (document.visibilityState === "visible") {
        void flushNow();
      }
    };

    const handlePageHide = () => {
      flushViaBeacon();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, [workspaceId, flushNow]);

  const enqueue = useCallback(
    (payload: MutationPayload): string => {
      const mutationId = generateClientUuid();
      if (!workspaceId) return mutationId;

      const entry: OutboxMutation = {
        mutationId,
        workspaceId,
        createdAt: Date.now(),
        status: "pending",
        retries: 0,
        payload,
      };

      // 1. Synchronous write to localStorage BEFORE returning — survives instant tab close!
      const next = [...mutationsRef.current, entry];
      persistAndSet(next);

      // 2. Immediately flush in background with keepalive: true
      queueMicrotask(() => {
        void flushNow();
      });

      return mutationId;
    },
    [workspaceId, persistAndSet, flushNow]
  );

  const registerDeferredCommit = useCallback(
    (key: string, payload: MutationPayload) => {
      deferredCommitsRef.current.set(key, { key, payload });
    },
    []
  );

  const cancelDeferredCommit = useCallback((key: string) => {
    deferredCommitsRef.current.delete(key);
  }, []);

  const retryFailed = useCallback(() => {
    const next = mutationsRef.current.map((m) =>
      m.status === "failed"
        ? { ...m, status: "pending" as const, retries: 0, lastError: undefined }
        : m
    );
    persistAndSet(next);
    void flushNow();
  }, [persistAndSet, flushNow]);

  const discardFailed = useCallback(() => {
    const next = mutationsRef.current.filter((m) => m.status !== "failed");
    persistAndSet(next);
    router.refresh();
  }, [persistAndSet, router]);

  const pendingCount = useMemo(
    () =>
      mutations.filter((m) => m.status === "pending" || m.status === "syncing")
        .length,
    [mutations]
  );

  const failedCount = useMemo(
    () => mutations.filter((m) => m.status === "failed").length,
    [mutations]
  );

  const value = useMemo<OptimisticContextValue>(
    () => ({
      workspaceId,
      mutations,
      pendingCount,
      failedCount,
      isSyncing,
      isOnline,
      enqueue,
      registerDeferredCommit,
      cancelDeferredCommit,
      retryFailed,
      discardFailed,
      flushNow,
    }),
    [
      workspaceId,
      mutations,
      pendingCount,
      failedCount,
      isSyncing,
      isOnline,
      enqueue,
      registerDeferredCommit,
      cancelDeferredCommit,
      retryFailed,
      discardFailed,
      flushNow,
    ]
  );

  const showSyncBar = failedCount > 0 || pendingCount > 0 || !isOnline;

  return (
    <OptimisticContext.Provider value={value}>
      {children}

      {showSyncBar ? (
        <div
          aria-live="polite"
          className="fixed top-3 right-3 z-40 flex items-center gap-2 rounded-lg border-2 border-[#121212] bg-white px-3 py-1.5 text-xs font-extrabold text-[#121212] shadow-[3px_3px_0px_0px_#121212] md:top-4 md:right-6"
        >
          {failedCount > 0 ? (
            <>
              <AlertTriangle
                className="h-3.5 w-3.5 shrink-0 text-rose-600"
                strokeWidth={2.5}
              />
              <span>{failedCount} gagal tersimpan</span>
              <button
                type="button"
                onClick={retryFailed}
                className="inline-flex items-center gap-1 rounded border border-[#121212] bg-[#FFDE59] px-2 py-0.5 text-[11px] font-extrabold hover:bg-[#ffd633]"
              >
                <RefreshCw className="h-3 w-3" strokeWidth={2.5} />
                Coba lagi
              </button>
              <button
                type="button"
                onClick={discardFailed}
                aria-label="Batalkan perubahan gagal"
                className="inline-flex items-center rounded border border-[#121212] bg-[#FF6B6B] p-0.5 hover:bg-[#ff5252]"
              >
                <Trash2 className="h-3 w-3" strokeWidth={2.5} />
              </button>
            </>
          ) : !isOnline ? (
            <>
              <CloudOff
                className="h-3.5 w-3.5 shrink-0 text-amber-600"
                strokeWidth={2.5}
              />
              <span>
                Offline
                {pendingCount > 0
                  ? ` · ${pendingCount} tersimpan lokal`
                  : ""}
              </span>
            </>
          ) : (
            <>
              <Loader2
                className="h-3.5 w-3.5 shrink-0 animate-spin text-[#121212]"
                strokeWidth={2.5}
              />
              <span>Menyinkronkan {pendingCount}...</span>
            </>
          )}
        </div>
      ) : null}
    </OptimisticContext.Provider>
  );
}

export function useOptimisticStore(): OptimisticContextValue {
  const ctx = useContext(OptimisticContext);
  if (!ctx) {
    throw new Error(
      "useOptimisticStore must be used within an OptimisticProvider"
    );
  }
  return ctx;
}
