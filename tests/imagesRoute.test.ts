import { beforeEach, describe, expect, it, vi } from "vitest";

const bucket = {
  list: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  getPublicUrl: vi.fn((p: string) => ({ data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/site-images/${p}` } })),
};
const from = vi.fn(() => bucket);

vi.mock("@/lib/store", () => ({ getSite: vi.fn(async () => ({ slug: "shop" })) }));
vi.mock("@/lib/supabase/server", () => ({
  currentUser: vi.fn(async () => ({ id: "u1" })),
  db: vi.fn(async () => ({ storage: { from } })),
}));
vi.mock("@/lib/rateLimit", async (orig) => ({ ...(await orig<typeof import("@/lib/rateLimit")>()), allow: vi.fn(() => true) }));

import { getSite } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { allow } from "@/lib/rateLimit";
import { DELETE, POST } from "@/app/api/sites/[slug]/images/route";
import { MAX_IMAGE_BYTES, MAX_SITE_IMAGES } from "@/lib/images";

const HOST = "sitekaki.test";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const MISSING = { message: "Bucket not found", statusCode: "404", status: 400 };

function post(file: Blob | string | null, headers: Record<string, string> = {}) {
  const fd = new FormData();
  if (file !== null) fd.append("file", file as Blob);
  return new Request(`https://${HOST}/api/sites/shop/images`, { method: "POST", body: fd, headers: { origin: `https://${HOST}`, host: HOST, ...headers } });
}
const del = (body: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://${HOST}/api/sites/shop/images`, { method: "DELETE", body: JSON.stringify(body), headers: { origin: `https://${HOST}`, host: HOST, "content-type": "application/json", ...headers } });
const ctx = (slug = "shop") => ({ params: Promise.resolve({ slug }) });
const jpeg = (bytes = JPEG, type = "image/jpeg") => new File([bytes as BlobPart], "IMG_0001.HEIC.jpg", { type });

beforeEach(() => {
  vi.clearAllMocks();
  bucket.list.mockResolvedValue({ data: [], error: null });
  bucket.upload.mockImplementation(async (path: string) => ({ data: { id: "1", path, fullPath: `site-images/${path}` }, error: null }));
  bucket.remove.mockResolvedValue({ data: [{ name: "x" }], error: null });
});

describe("POST /api/sites/[slug]/images", () => {
  it("403 for a foreign Origin, before auth or storage", async () => {
    expect((await POST(post(jpeg(), { origin: "https://evil.test" }), ctx())).status).toBe(403);
    expect(currentUser).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });
  it("401 when signed out", async () => {
    vi.mocked(currentUser).mockResolvedValueOnce(null as never);
    expect((await POST(post(jpeg()), ctx())).status).toBe(401);
    expect(from).not.toHaveBeenCalled();
  });
  it("404 for a site the user does not own, or a malformed slug", async () => {
    vi.mocked(getSite).mockResolvedValueOnce(null);
    expect((await POST(post(jpeg()), ctx())).status).toBe(404);
    expect((await POST(post(jpeg()), ctx("../x"))).status).toBe(404);
    expect(from).not.toHaveBeenCalled();
  });
  it("429 when the per-user burst limit is used up", async () => {
    vi.mocked(allow).mockReturnValueOnce(false);
    expect((await POST(post(jpeg()), ctx())).status).toBe(429);
    expect(allow).toHaveBeenCalledWith("img:u1", expect.any(Number));
  });
  it("400 without a file", async () => {
    expect((await POST(post(null), ctx())).status).toBe(400);
    expect((await POST(post("not a file"), ctx())).status).toBe(400);
  });
  it("413 for a file over 2 MB (and for a declared huge body)", async () => {
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
    big.set(JPEG);
    const res = await POST(post(jpeg(big)), ctx());
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: "too_large" });
    expect((await POST(post(jpeg(), { "content-length": String(10 * 1024 * 1024) }), ctx())).status).toBe(413);
    expect(bucket.upload).not.toHaveBeenCalled();
  });
  it("415 for SVG, a lying declared type, or an image/HTML polyglot", async () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect((await POST(post(jpeg(svg, "image/svg+xml")), ctx())).status).toBe(415);
    expect((await POST(post(jpeg(svg, "image/jpeg")), ctx())).status).toBe(415);
    expect((await POST(post(jpeg(JPEG, "image/png")), ctx())).status).toBe(415);
    const poly = new Uint8Array([...JPEG, ...new TextEncoder().encode("<html><script>alert(1)</script>")]);
    expect((await POST(post(jpeg(poly)), ctx())).status).toBe(415);
    expect(bucket.upload).not.toHaveBeenCalled();
  });
  it("409 when the site already has the most photos it may keep", async () => {
    bucket.list.mockResolvedValueOnce({ data: Array.from({ length: MAX_SITE_IMAGES }, (_, i) => ({ id: String(i), name: `${i}.jpg` })), error: null });
    const res = await POST(post(jpeg()), ctx());
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "quota" });
    expect(bucket.list).toHaveBeenCalledWith("shop", expect.anything());
    expect(bucket.upload).not.toHaveBeenCalled();
  });
  it("501 storage_off when the bucket does not exist (list or upload)", async () => {
    bucket.list.mockResolvedValueOnce({ data: null, error: MISSING });
    let res = await POST(post(jpeg()), ctx());
    expect(res.status).toBe(501);
    expect(await res.json()).toEqual({ error: "storage_off" });
    bucket.upload.mockResolvedValueOnce({ data: null, error: MISSING });
    res = await POST(post(jpeg()), ctx());
    expect(res.status).toBe(501);
  });
  it("500 for other storage errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    bucket.upload.mockResolvedValueOnce({ data: null, error: { message: "new row violates row-level security policy" } });
    expect((await POST(post(jpeg()), ctx())).status).toBe(500);
    bucket.list.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    expect((await POST(post(jpeg()), ctx())).status).toBe(500);
  });
  it("201 stores <slug>/<random>.jpg with the sniffed type and returns the public URL", async () => {
    const res = await POST(post(jpeg()), ctx());
    expect(res.status).toBe(201);
    expect(from).toHaveBeenCalledWith("site-images");
    const [path, body, opts] = bucket.upload.mock.calls[0];
    expect(path).toMatch(/^shop\/[0-9a-f]{16}\.jpg$/);
    expect(path).not.toContain("IMG_0001");
    expect((body as Blob).type).toBe("image/jpeg");
    expect(opts).toMatchObject({ contentType: "image/jpeg", upsert: false });
    expect(Number(opts.cacheControl)).toBeGreaterThanOrEqual(86400 * 30);
    expect(await res.json()).toEqual({ url: `https://x.supabase.co/storage/v1/object/public/site-images/${path}` });
  });
});

describe("DELETE /api/sites/[slug]/images", () => {
  const P = "shop/0123456789abcdef.jpg";
  it("403 / 401 / 404 gates", async () => {
    expect((await DELETE(del({ path: P }, { origin: "https://evil.test" }), ctx())).status).toBe(403);
    vi.mocked(currentUser).mockResolvedValueOnce(null as never);
    expect((await DELETE(del({ path: P }), ctx())).status).toBe(401);
    vi.mocked(getSite).mockResolvedValueOnce(null);
    expect((await DELETE(del({ path: P }), ctx())).status).toBe(404);
    expect(bucket.remove).not.toHaveBeenCalled();
  });
  it("400 for any path outside this site's folder", async () => {
    for (const path of ["other/0123456789abcdef.jpg", "shop/../other/0123456789abcdef.jpg", "shop/x.jpg", "", null, [P]]) {
      expect((await DELETE(del({ path }), ctx())).status, String(path)).toBe(400);
    }
    expect((await DELETE(new Request(`https://${HOST}/x`, { method: "DELETE", body: "nope", headers: { origin: `https://${HOST}`, host: HOST } }), ctx())).status).toBe(400);
    expect(bucket.remove).not.toHaveBeenCalled();
  });
  it("200 when removed, 404 when nothing was removed, 501 without the bucket", async () => {
    let res = await DELETE(del({ path: P }), ctx());
    expect(res.status).toBe(200);
    expect(bucket.remove).toHaveBeenCalledWith([P]);
    bucket.remove.mockResolvedValueOnce({ data: [], error: null });
    res = await DELETE(del({ path: P }), ctx());
    expect(res.status).toBe(404);
    bucket.remove.mockResolvedValueOnce({ data: null, error: MISSING });
    res = await DELETE(del({ path: P }), ctx());
    expect(res.status).toBe(501);
    expect(await res.json()).toEqual({ error: "storage_off" });
  });
});
