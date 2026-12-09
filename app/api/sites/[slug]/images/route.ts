import { NextResponse } from "next/server";
import { allow, sameOrigin } from "@/lib/rateLimit";
import { getSite, listOwnerDocs } from "@/lib/store";
import { currentUser, db } from "@/lib/supabase/server";
import { SLUG_RE } from "@/lib/types";
import { checkImage, clientInUse, IMAGE_BUCKET, isBucketMissing, isSitePath, listSiteImages, MAX_IMAGE_BYTES, MAX_SITE_IMAGES, newImagePath, readCapped, StoredPhoto, usedImagePaths } from "@/lib/images";

type Ctx = { params: Promise<{ slug: string }> };

const json = (body: unknown, status: number) => NextResponse.json(body, { status });
const OFF = () => json({ error: "storage_off" }, 501);
type GateSite = NonNullable<Awaited<ReturnType<typeof getSite>>>;

/**
 * Checks shared by upload and delete: same-site request, signed in, and the
 * site is one the owner can see (row-level security hides everyone else's).
 * Storage policies check ownership again on every write.
 */
async function gate(req: Request, params: Ctx["params"], write = true): Promise<{ slug: string; site: GateSite } | { res: NextResponse }> {
  // Browsers send no Origin on a same-site GET, so reads only refuse cross-site requests.
  if (write ? !sameOrigin(req) : req.headers.get("sec-fetch-site") === "cross-site") return { res: json({ error: "origin" }, 403) };
  const user = await currentUser();
  if (!user) return { res: json({ error: "auth" }, 401) };
  const { slug } = await params;
  const site = SLUG_RE.test(slug) ? await getSite(slug) : null;
  if (!site) return { res: json({ error: "not found" }, 404) };
  if (!allow(`${write ? "img" : "imgls"}:${user.id}`, write ? 20 : 60)) return { res: json({ error: "busy" }, 429) };
  return { slug, site };
}

/** Multipart framing around one file is small; anything past this is not a single photo. */
const BODY_LIMIT = MAX_IMAGE_BYTES + 64 * 1024;

/**
 * Paths referenced by this site's saved draft and published copy and by every
 * other site of the owner (a duplicated site keeps the source's photo URLs).
 * Throws when the owner's sites cannot be read.
 */
async function serverInUse(site: GateSite): Promise<Set<string>> {
  const others = await listOwnerDocs();
  return usedImagePaths([site.draft, site.published, others.map((s) => [s.draft, s.published])]);
}

/** Lists this site's stored photos (newest first) with whether this site (saved draft or published copy) or another of the owner's sites uses each. */
export async function GET(req: Request, { params }: Ctx) {
  const g = await gate(req, params, false);
  if ("res" in g) return g.res;
  const bucket = (await db()).storage.from(IMAGE_BUCKET);
  let files;
  try {
    files = await listSiteImages(bucket, g.slug);
  } catch (e) {
    if (isBucketMissing(e)) return OFF();
    console.error("image list failed", (e as { message?: string })?.message);
    return json({ error: "failed" }, 500);
  }
  let used: Set<string>;
  try {
    used = await serverInUse(g.site);
  } catch (e) {
    // Only a hint for the picker (DELETE checks again), so fall back to this site alone.
    console.error("owner sites read failed", e instanceof Error ? e.message : e);
    used = usedImagePaths({ draft: g.site.draft, published: g.site.published });
  }
  const images: StoredPhoto[] = files
    .map((f) => {
      const path = `${g.slug}/${f.name}`;
      return { path, url: bucket.getPublicUrl(path).data.publicUrl, used: used.has(path), createdAt: f.createdAt, size: f.size };
    })
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  return NextResponse.json({ images, max: MAX_SITE_IMAGES }, { status: 200, headers: { "cache-control": "no-store" } });
}

/** Uploads one photo (multipart field `file`) for the signed-in owner's site. Replies `{ url }`. */
export async function POST(req: Request, { params }: Ctx) {
  const g = await gate(req, params);
  if ("res" in g) return g.res;
  const slug = g.slug;

  // Refuse obvious floods before reading the body. Multipart adds a little overhead.
  const declaredLen = Number(req.headers.get("content-length") ?? 0);
  if (declaredLen > BODY_LIMIT) return json({ error: "too_large" }, 413);

  // Read with a hard cap whether or not Content-Length was sent (a chunked body has none),
  // so nothing past the limit is ever buffered; then parse the bytes we kept.
  let raw: Uint8Array | null;
  try {
    raw = await readCapped(req.body, BODY_LIMIT);
  } catch {
    return json({ error: "bad request" }, 400);
  }
  if (!raw) return json({ error: "too_large" }, 413);
  const form = await new Response(raw as BlobPart, { headers: { "content-type": req.headers.get("content-type") ?? "" } }).formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") return json({ error: "bad request" }, 400);
  if (file.size > MAX_IMAGE_BYTES) return json({ error: "too_large" }, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkImage(bytes, file.type);
  if (!check.ok) return check.error === "too_large" ? json({ error: "too_large" }, 413) : json({ error: "type" }, 415);

  const bucket = (await db()).storage.from(IMAGE_BUCKET);
  // Count every file, page by page: one short page must never hide the rest.
  try {
    if ((await listSiteImages(bucket, slug)).length >= MAX_SITE_IMAGES) return json({ error: "quota" }, 409);
  } catch (e) {
    if (isBucketMissing(e)) return OFF();
    console.error("image list failed", (e as { message?: string })?.message);
    return json({ error: "failed" }, 500);
  }

  const path = newImagePath(slug, check.type);
  const up = await bucket.upload(path, new Blob([bytes], { type: check.type }), {
    contentType: check.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (up.error) {
    if (isBucketMissing(up.error)) return OFF();
    console.error("image upload failed", up.error.message);
    return json({ error: "failed" }, 500);
  }
  // Two uploads at once can both pass the count above. Count again: whichever pushed the folder
  // past the limit takes its own file back out, so the race can never leave more than the quota.
  try {
    if ((await listSiteImages(bucket, slug)).length > MAX_SITE_IMAGES) {
      const back = await bucket.remove([path]);
      if (back.error) console.error("image quota rollback failed", back.error.message);
      return json({ error: "quota" }, 409);
    }
  } catch (e) {
    // The upload itself worked; a failed recount only means the race check is skipped this time.
    console.error("image recount failed", (e as { message?: string })?.message);
  }
  return json({ url: bucket.getPublicUrl(path).data.publicUrl }, 201);
}

/**
 * Removes one unused photo (`{ path, inUse? }`) from this site's folder.
 * Refused (409 in_use) while the saved draft, the published copy, another of the
 * owner's sites, or the editor's own list (`inUse`) references it.
 */
export async function DELETE(req: Request, { params }: Ctx) {
  const g = await gate(req, params);
  if ("res" in g) return g.res;
  const body = await req.json().catch(() => null);
  const path = body?.path;
  if (!isSitePath(path, g.slug)) return json({ error: "bad request" }, 400);
  // `inUse` is what the editor still references in its live doc and its undo/redo snapshots
  // (state the server never sees). It is advisory: it protects the owner from deleting a photo
  // their own Ctrl+Z would bring back, and a client can only use it to refuse its own deletes.
  // It is NOT a security boundary; the saved and published copies are checked here regardless.
  if (clientInUse(body?.inUse, g.slug).has(path)) return json({ error: "in_use" }, 409);
  let used: Set<string>;
  try {
    used = await serverInUse(g.site);
  } catch (e) {
    console.error("owner sites read failed", e instanceof Error ? e.message : e);
    return json({ error: "failed" }, 500);
  }
  // A photo something still shows must not disappear from under it.
  if (used.has(path)) return json({ error: "in_use" }, 409);
  const res = await (await db()).storage.from(IMAGE_BUCKET).remove([path]);
  if (res.error) {
    if (isBucketMissing(res.error)) return OFF();
    console.error("image delete failed", res.error.message);
    return json({ error: "failed" }, 500);
  }
  return json({ ok: res.data.length > 0 }, res.data.length > 0 ? 200 : 404);
}
