/**
 * Per-visitor burst limit, kept in memory (so per server instance, and reset
 * on a cold start). It is only a cheap first filter that saves a database call
 * for an obvious flood; the limits that actually hold, per visitor and per
 * site, live in the database.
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

/**
 * The visitor's address. On Vercel the platform sets x-vercel-forwarded-for /
 * x-real-ip itself, so a visitor cannot choose them. Failing that, the last
 * x-forwarded-for entry is the one our own proxy appended; the first entry is
 * whatever the visitor sent and is never used.
 */
export const clientIp = (req: Request) => {
  const h = req.headers;
  const direct = (h.get("x-vercel-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0].trim();
  if (direct) return direct;
  const chain = (h.get("x-forwarded-for") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  return chain[chain.length - 1] || "unknown";
};

/**
 * True only for a browser request made from this same site. Browsers always
 * send Origin on a POST, so a missing or foreign one is refused. This keeps
 * other websites from driving the endpoint; it is not a substitute for the
 * limits in the database.
 */
export function sameOrigin(req: Request): boolean {
  if (req.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}
