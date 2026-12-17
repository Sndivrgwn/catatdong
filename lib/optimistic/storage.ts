import type { OutboxMutation } from "@/lib/optimistic/types";

const STORAGE_PREFIX = "catatdong:outbox:v1:";
const MAX_ITEMS = 250;

function getKey(workspaceId: string): string {
  return `${STORAGE_PREFIX}${workspaceId}`;
}

export function generateClientUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback RFC4122 v4 UUID generator
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function readOutbox(workspaceId: string): OutboxMutation[] {
  if (typeof window === "undefined" || !workspaceId) return [];
  try {
    const raw = window.localStorage.getItem(getKey(workspaceId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is OutboxMutation =>
          Boolean(item) &&
          typeof item.mutationId === "string" &&
          typeof item.payload?.kind === "string"
      )
      .map((item) => ({
        ...item,
        // Any item stuck in "syncing" from a closed/crashed tab becomes "pending" again on reload
        status: item.status === "syncing" ? "pending" : item.status,
      }));
  } catch {
    return [];
  }
}

export function writeOutbox(
  workspaceId: string,
  items: OutboxMutation[]
): void {
  if (typeof window === "undefined" || !workspaceId) return;
  try {
    const trimmed = items.slice(-MAX_ITEMS);
    if (trimmed.length === 0) {
      window.localStorage.removeItem(getKey(workspaceId));
    } else {
      window.localStorage.setItem(getKey(workspaceId), JSON.stringify(trimmed));
    }
  } catch {
    // Storage quota or private mode fallback; in-memory queue still syncs
  }
}
