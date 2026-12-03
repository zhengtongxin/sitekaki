/**
 * Per-visitor burst limit, kept in memory (so per server instance). It stops
 * one client hammering an endpoint; the daily ceiling lives in the database.
 */
const WINDOW_MS = 60_000;
const MAX_TRACKED = 5000;
const buckets = new Map<string, { start: number; count: number }>();

export function allow(key: string, limitPerMinute: number, now = Date.now()): boolean {
  let b = buckets.get(key);
  if (!b || now - b.start >= WINDOW_MS) {
    b = { start: now, count: 0 };
    buckets.delete(key);
    buckets.set(key, b);
    if (buckets.size > MAX_TRACKED) buckets.delete(buckets.keys().next().value!);
  }
  b.count += 1;
  return b.count <= limitPerMinute;
}

export const clientIp = (req: Request) =>
  (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
