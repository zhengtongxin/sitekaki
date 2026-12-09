import { NextResponse } from "next/server";
import { allow, sameOrigin } from "@/lib/rateLimit";
import { getSite } from "@/lib/store";
import { currentUser, db } from "@/lib/supabase/server";
import { SLUG_RE } from "@/lib/types";
import { checkImage, IMAGE_BUCKET, isBucketMissing, isSitePath, MAX_IMAGE_BYTES, MAX_SITE_IMAGES, newImagePath } from "@/lib/images";

type Ctx = { params: Promise<{ slug: string }> };

const json = (body: unknown, status: number) => NextResponse.json(body, { status });
const OFF = () => json({ error: "storage_off" }, 501);

/**
 * Checks shared by upload and delete: same-site request, signed in, and the
 * site is one the owner can see (row-level security hides everyone else's).
 * Storage policies check ownership again on every write.
 */
async function gate(req: Request, params: Ctx["params"]): Promise<{ slug: string } | { res: NextResponse }> {
  if (!sameOrigin(req)) return { res: json({ error: "origin" }, 403) };
  const user = await currentUser();
  if (!user) return { res: json({ error: "auth" }, 401) };
  const { slug } = await params;
  if (!SLUG_RE.test(slug) || !(await getSite(slug))) return { res: json({ error: "not found" }, 404) };
  if (!allow(`img:${user.id}`, 20)) return { res: json({ error: "busy" }, 429) };
  return { slug };
}

/** Uploads one photo (multipart field `file`) for the signed-in owner's site. Replies `{ url }`. */
export async function POST(req: Request, { params }: Ctx) {
  const g = await gate(req, params);
  if ("res" in g) return g.res;
  const slug = g.slug;

  // Refuse obvious floods before reading the body. Multipart adds a little overhead.
  const declaredLen = Number(req.headers.get("content-length") ?? 0);
  if (declaredLen > MAX_IMAGE_BYTES + 64 * 1024) return json({ error: "too_large" }, 413);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") return json({ error: "bad request" }, 400);
  if (file.size > MAX_IMAGE_BYTES) return json({ error: "too_large" }, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkImage(bytes, file.type);
  if (!check.ok) return check.error === "too_large" ? json({ error: "too_large" }, 413) : json({ error: "type" }, 415);

  const bucket = (await db()).storage.from(IMAGE_BUCKET);
  const listed = await bucket.list(slug, { limit: MAX_SITE_IMAGES + 10 });
  if (listed.error) {
    if (isBucketMissing(listed.error)) return OFF();
    console.error("image list failed", listed.error.message);
    return json({ error: "failed" }, 500);
  }
  if (listed.data.filter((o) => o.id).length >= MAX_SITE_IMAGES) return json({ error: "quota" }, 409);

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
  return json({ url: bucket.getPublicUrl(path).data.publicUrl }, 201);
}

/** Removes one photo (`{ path }`) from this site's folder. */
export async function DELETE(req: Request, { params }: Ctx) {
  const g = await gate(req, params);
  if ("res" in g) return g.res;
  const body = await req.json().catch(() => null);
  const path = body?.path;
  if (!isSitePath(path, g.slug)) return json({ error: "bad request" }, 400);
  const res = await (await db()).storage.from(IMAGE_BUCKET).remove([path]);
  if (res.error) {
    if (isBucketMissing(res.error)) return OFF();
    console.error("image delete failed", res.error.message);
    return json({ error: "failed" }, 500);
  }
  return json({ ok: res.data.length > 0 }, res.data.length > 0 ? 200 : 404);
}
