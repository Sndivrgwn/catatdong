/**
 * Rate limiter berbasis Upstash Redis REST API (kompatibel Edge & Node)
 * dengan fallback in-memory otomatis saat env Upstash belum diset di lokal.
 *
 * Env produksi:
 * - UPSTASH_REDIS_REST_URL
 * - UPSTASH_REDIS_REST_TOKEN
 */

type RateLimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
};

type MemoryEntry = {
  count: number;
  expiresAt: number;
};

const memoryStore = new Map<string, MemoryEntry>();

function checkMemoryLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const existing = memoryStore.get(key);

  if (!existing || existing.expiresAt <= now) {
    const expiresAt = now + windowMs;
    memoryStore.set(key, { count: 1, expiresAt });
    return {
      success: true,
      limit: maxRequests,
      remaining: Math.max(0, maxRequests - 1),
      reset: expiresAt,
    };
  }

  existing.count += 1;
  return {
    success: existing.count <= maxRequests,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - existing.count),
    reset: existing.expiresAt,
  };
}

async function checkUpstashLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitResult | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  try {
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, String(windowSeconds), "NX"],
        ["PTTL", key],
      ]),
      cache: "no-store",
    });

    if (!res.ok) return null;

    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data[0]?.result ?? 1);
    const pttl = Number(data[2]?.result ?? windowSeconds * 1000);
    const reset = Date.now() + Math.max(0, pttl);

    return {
      success: count <= maxRequests,
      limit: maxRequests,
      remaining: Math.max(0, maxRequests - count),
      reset,
    };
  } catch {
    // Fail-open ke memory fallback jika jaringan ke Redis sementara bermasalah
    return null;
  }
}

function createRateLimiter(
  prefix: string,
  maxRequests: number,
  windowSeconds: number
) {
  return {
    async limit(identifier: string): Promise<RateLimitResult> {
      const safeId = identifier.trim() || "anonymous";
      const key = `catatdong:rl:${prefix}:${safeId}`;

      const upstashResult = await checkUpstashLimit(
        key,
        maxRequests,
        windowSeconds
      );
      if (upstashResult) return upstashResult;

      return checkMemoryLimit(key, maxRequests, windowSeconds * 1000);
    },
  };
}

/** 10 percobaan per menit per IP untuk login, register, reset password */
export const ratelimitAuth = createRateLimiter("auth", 10, 60);

/** 60 mutasi per menit per user ID untuk transaksi, akun, kategori, anggaran, profil */
export const ratelimitMutation = createRateLimiter("mutation", 60, 60);
