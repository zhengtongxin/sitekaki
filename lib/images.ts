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

/** The site slug in an editor path such as `/builder/<slug>` or `/builder/<slug>/enquiries`. */
export function slugFromPath(path: string | null | undefined): string | null {
  const m = /^\/builder\/([a-z0-9][a-z0-9-]{1,30}[a-z0-9])(?:\/|$)/.exec(path ?? "");
  return m ? m[1] : null;
}
