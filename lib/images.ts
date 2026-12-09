/**
 * Photo upload helpers shared by the upload route and the editor's ImageField.
 * Pure: no server-only or browser-only imports, so both sides and the tests use them.
 */

/** Storage bucket created by supabase/migrations/20261210000000_site_images_bucket.sql. */
export const IMAGE_BUCKET = "site-images";
/** Largest file the route (and the bucket) accepts. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
/** Most photos one site may keep in storage. */
export const MAX_SITE_IMAGES = 60;
/** Longest side, in pixels, after the editor downscales a photo. */
export const MAX_IMAGE_SIDE = 1600;
/** Files smaller than this, and already within MAX_IMAGE_SIDE, are uploaded as they are. */
export const SKIP_DOWNSCALE_BYTES = 400 * 1024;

export type ImageType = "image/jpeg" | "image/png" | "image/webp";
export const IMAGE_TYPES: readonly ImageType[] = ["image/jpeg", "image/png", "image/webp"];
export const IMAGE_EXT: Record<ImageType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
/** For <input type="file" accept>. */
export const IMAGE_ACCEPT = IMAGE_TYPES.join(",");

const startsWith = (b: Uint8Array, sig: number[], at = 0) => b.length >= at + sig.length && sig.every((x, i) => b[at + i] === x);

/**
 * The real type of an image from its first bytes, or null for anything that is
 * not a JPEG, PNG or WebP (SVG, GIF, HTML, PDF, HEIC, …). The declared type and
 * file name are never trusted.
 */
export function sniffImage(b: Uint8Array): ImageType | null {
  if (startsWith(b, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  // "RIFF" <size> "WEBP"
  if (startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

const MARKUP = /<\s*(script|html|svg|!doctype|iframe|object|embed|body|head|\?xml)\b/i;

/**
 * True when the start of the file carries markup. A real photo never does; a
 * polyglot (valid image header followed by HTML or SVG) does, and would be
 * dangerous if a browser were ever talked into rendering it as a page.
 */
export function looksLikeMarkup(b: Uint8Array, scan = 2048): boolean {
  const head = b.subarray(0, Math.min(b.length, scan));
  let s = "";
  for (let i = 0; i < head.length; i++) s += String.fromCharCode(head[i]);
  return MARKUP.test(s);
}

export type ImageCheck = { ok: true; type: ImageType } | { ok: false; error: "too_large" | "empty" | "type" };

/** Size, declared type and magic bytes must all agree. */
export function checkImage(bytes: Uint8Array, declared: string): ImageCheck {
  if (bytes.length === 0) return { ok: false, error: "empty" };
  if (bytes.length > MAX_IMAGE_BYTES) return { ok: false, error: "too_large" };
  const type = sniffImage(bytes);
  if (!type || type !== declared.trim().toLowerCase() || looksLikeMarkup(bytes)) return { ok: false, error: "type" };
  return { ok: true, type };
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

/** `<slug>/<16 random hex>.<ext>`: never the owner's file name. */
export function newImagePath(slug: string, type: ImageType, rand: Uint8Array = crypto.getRandomValues(new Uint8Array(8))): string {
  return `${slug}/${hex(rand.subarray(0, 8))}.${IMAGE_EXT[type]}`;
}

const PATH_RE = /^([a-z0-9][a-z0-9-]{1,30}[a-z0-9])\/[0-9a-f]{16}\.(jpg|png|webp)$/;

/** True only for a path this route could have created inside `slug`'s folder. */
export function isSitePath(path: unknown, slug: string): path is string {
  if (typeof path !== "string" || path.length > 80) return false;
  const m = PATH_RE.exec(path);
  return !!m && m[1] === slug;
}

/** True when a Storage error means the bucket has not been created yet. */
export function isBucketMissing(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { message?: unknown; code?: unknown; error?: unknown };
  if (e.code === "NoSuchBucket") return true;
  return [e.message, e.error].some((x) => typeof x === "string" && /bucket not found/i.test(x));
}

/** Fits w×h inside max×max, keeping the aspect ratio; never enlarges. */
export function fitWithin(w: number, h: number, max = MAX_IMAGE_SIDE): { w: number; h: number } {
  if (!(w > 0 && h > 0)) return { w: 0, h: 0 };
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

export type UploadError = "too_large" | "type" | "quota" | "auth" | "storage_off" | "busy" | "failed";

/** Maps the route's reply to the message the editor shows. */
export function uploadError(status: number, body: unknown): UploadError {
  const code = body && typeof body === "object" ? (body as { error?: unknown }).error : undefined;
  if (code === "storage_off") return "storage_off";
  if (status === 401) return "auth";
  if (status === 413 || code === "too_large") return "too_large";
  if (status === 415 || code === "type") return "type";
  if (code === "quota") return "quota";
  if (status === 429) return "busy";
  return "failed";
}

/** Where Supabase serves a public object of the bucket from. */
const PUBLIC_URL_RE = new RegExp(`/storage/v1/object/public/${IMAGE_BUCKET}/([a-z0-9][a-z0-9-]{1,30}[a-z0-9]/[0-9a-f]{16}\\.(?:jpg|png|webp))`, "g");

/**
 * Storage paths (`<slug>/<hex>.<ext>`) of this bucket's public URLs found anywhere
 * in a value (a site doc, or `{ draft, published }`): every string, at any depth.
 */
export function usedImagePaths(doc: unknown): Set<string> {
  const out = new Set<string>();
  let text: string;
  try {
    text = JSON.stringify(doc) ?? "";
  } catch {
    return out;
  }
  for (const m of text.matchAll(PUBLIC_URL_RE)) out.add(m[1]);
  return out;
}

/** The part of a storage bucket the helpers below need (kept structural so tests can fake it). */
export interface ListableBucket {
  list(path: string, opts: { limit: number; offset: number }): PromiseLike<{ data: { id?: string | null; name: string; created_at?: string | null; metadata?: { size?: number } | null }[] | null; error: { message?: string } | null }>;
}
export type StoredImage = { name: string; createdAt: string | null; size: number | null };

/** Page size for folder listings. */
export const LIST_PAGE = 100;

/**
 * Every file in `<slug>/`, read page by page so a long folder is never
 * under-counted. Folders (no id) are skipped. Throws the storage error.
 */
export async function listSiteImages(bucket: ListableBucket, slug: string): Promise<StoredImage[]> {
  const out: StoredImage[] = [];
  for (let offset = 0, guard = 0; guard < 50; guard++, offset += LIST_PAGE) {
    const { data, error } = await bucket.list(slug, { limit: LIST_PAGE, offset });
    if (error) throw error;
    const page = data ?? [];
    for (const o of page) if (o.id) out.push({ name: o.name, createdAt: o.created_at ?? null, size: o.metadata?.size ?? null });
    if (page.length < LIST_PAGE) break;
  }
  return out;
}

type RemovableBucket = ListableBucket & { remove(paths: string[]): PromiseLike<{ data: unknown[] | null; error: { message?: string } | null }> };

/**
 * Removes every file in `<slug>/` whose path is not in `keep` (paths that some
 * site still references), in batches. Best effort: failures are logged, never
 * thrown; a missing bucket is skipped silently. Returns how many were removed
 * and how many were left in place because `keep` lists them.
 */
export async function purgeUnusedImages(bucket: RemovableBucket, slug: string, keep: ReadonlySet<string>): Promise<{ removed: number; kept: number }> {
  let removed = 0;
  let kept = 0;
  try {
    const all = (await listSiteImages(bucket, slug)).map((f) => `${slug}/${f.name}`);
    const doomed = all.filter((p) => !keep.has(p));
    kept = all.length - doomed.length;
    for (let i = 0; i < doomed.length; i += LIST_PAGE) {
      const res = await bucket.remove(doomed.slice(i, i + LIST_PAGE));
      if (res.error) {
        if (!isBucketMissing(res.error)) console.error("site images cleanup failed", res.error.message);
        break;
      }
      removed += res.data?.length ?? 0;
    }
  } catch (e) {
    if (!isBucketMissing(e)) console.error("site images cleanup failed", e instanceof Error ? e.message : (e as { message?: string })?.message);
  }
  return { removed, kept };
}

/** Removes every file in `<slug>/` (see purgeUnusedImages). Returns how many were removed. */
export async function purgeSiteImages(bucket: RemovableBucket, slug: string): Promise<number> {
  return (await purgeUnusedImages(bucket, slug, new Set())).removed;
}

/** Most paths the editor sends with a delete request as "still in my undo history". */
export const MAX_CLIENT_PATHS = 300;

/**
 * The editor's list of `slug`'s photo paths it still references (live doc and
 * undo/redo snapshots), as sent with DELETE. Anything malformed or outside the
 * folder is dropped and the list is capped, so a client can never make the
 * check expensive.
 */
export function clientInUse(raw: unknown, slug: string): Set<string> {
  const out = new Set<string>();
  if (!Array.isArray(raw)) return out;
  for (const p of raw.slice(0, MAX_CLIENT_PATHS)) if (isSitePath(p, slug)) out.add(p);
  return out;
}

/** The editor side of clientInUse: `slug`'s paths referenced by any of `docs`, capped. */
export function editorInUse(docs: readonly unknown[], slug: string): string[] {
  const prefix = `${slug}/`;
  return [...usedImagePaths(docs)].filter((p) => p.startsWith(prefix)).slice(0, MAX_CLIENT_PATHS);
}

/**
 * Reads a request body, giving up (null) as soon as more than `limit` bytes
 * have arrived, so a body without Content-Length (chunked) is never buffered
 * past the cap. The stream is cancelled on the way out.
 */
export async function readCapped(body: ReadableStream<Uint8Array> | null, limit: number): Promise<Uint8Array | null> {
  if (!body) return new Uint8Array(0);
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

/** One stored photo as the GET route reports it. */
export type StoredPhoto = { path: string; url: string; used: boolean; createdAt: string | null; size: number | null };
