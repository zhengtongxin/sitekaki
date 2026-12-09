import { beforeEach, describe, expect, it, vi } from "vitest";

const bucket = {
  list: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  getPublicUrl: vi.fn((p: string) => ({ data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/site-images/${p}` } })),
};
const from = vi.fn(() => bucket);

vi.mock("@/lib/store", () => ({ getSite: vi.fn(async () => ({ slug: "shop" })), listOwnerDocs: vi.fn(async () => []) }));
vi.mock("@/lib/supabase/server", () => ({
  currentUser: vi.fn(async () => ({ id: "u1" })),
  db: vi.fn(async () => ({ storage: { from } })),
}));
vi.mock("@/lib/rateLimit", async (orig) => ({ ...(await orig<typeof import("@/lib/rateLimit")>()), allow: vi.fn(() => true) }));

import { getSite, listOwnerDocs } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { allow } from "@/lib/rateLimit";
import { DELETE, GET, POST } from "@/app/api/sites/[slug]/images/route";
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
  it("counts every page of the folder, so a short first page cannot hide the quota", async () => {
    const page = (n: number, withId: boolean, from = 0) => Array.from({ length: n }, (_, i) => ({ id: withId ? String(from + i) : null, name: `${from + i}.jpg` }));
    // 100 entries on page 1 (only 50 of them files), 20 files on page 2: 70 in all.
    bucket.list.mockImplementation(async (_p: string, o: { offset: number }) => ({ data: o.offset === 0 ? [...page(50, true), ...page(50, false, 50)] : page(20, true, 200), error: null }));
    const res = await POST(post(jpeg()), ctx());
    expect(res.status).toBe(409);
    expect(bucket.list.mock.calls.map((c) => c[1])).toEqual([{ limit: 100, offset: 0 }, { limit: 100, offset: 100 }]);
    expect(bucket.upload).not.toHaveBeenCalled();
  });
  it("still uploads at 59 photos", async () => {
    bucket.list.mockResolvedValueOnce({ data: Array.from({ length: MAX_SITE_IMAGES - 1 }, (_, i) => ({ id: String(i), name: `${i}.jpg` })), error: null });
    expect((await POST(post(jpeg()), ctx())).status).toBe(201);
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

describe("GET /api/sites/[slug]/images", () => {
  const A = "shop/aaaaaaaaaaaaaaaa.jpg";
  const B = "shop/bbbbbbbbbbbbbbbb.png";
  const C = "shop/cccccccccccccccc.webp";
  const url = (p: string) => `https://x.supabase.co/storage/v1/object/public/site-images/${p}`;
  const get = (headers: Record<string, string> = {}) => new Request(`https://${HOST}/api/sites/shop/images`, { headers: { origin: `https://${HOST}`, host: HOST, ...headers } });
  const files = [
    { id: "1", name: "aaaaaaaaaaaaaaaa.jpg", created_at: "2026-12-01T00:00:00Z", metadata: { size: 100 } },
    { id: "2", name: "bbbbbbbbbbbbbbbb.png", created_at: "2026-12-03T00:00:00Z", metadata: { size: 200 } },
    { id: "3", name: "cccccccccccccccc.webp", created_at: "2026-12-02T00:00:00Z", metadata: { size: 300 } },
    { id: null, name: "folder" },
  ];
  it("works without an Origin header (same-site GET), refuses cross-site", async () => {
    bucket.list.mockResolvedValueOnce({ data: [], error: null });
    expect((await GET(new Request(`https://${HOST}/api/sites/shop/images`, { headers: { host: HOST } }), ctx())).status).toBe(200);
    expect((await GET(get({ "sec-fetch-site": "cross-site" }), ctx())).status).toBe(403);
    expect(from).toHaveBeenCalledTimes(1);
  });
  it("401 / 404 gates", async () => {
    vi.mocked(currentUser).mockResolvedValueOnce(null as never);
    expect((await GET(get(), ctx())).status).toBe(401);
    vi.mocked(getSite).mockResolvedValueOnce(null);
    expect((await GET(get(), ctx())).status).toBe(404);
    expect(from).not.toHaveBeenCalled();
  });
  it("lists newest first; used = in the saved draft OR the published copy", async () => {
    vi.mocked(getSite).mockResolvedValueOnce({ slug: "shop", draft: { blocks: [{ data: { image: url(A) } }] }, published: { blocks: [{ data: { items: [{ logo: url(B) }] } }] } } as never);
    bucket.list.mockResolvedValueOnce({ data: files, error: null });
    const res = await GET(get(), ctx());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.max).toBe(MAX_SITE_IMAGES);
    expect(body.images.map((i: { path: string; used: boolean }) => [i.path, i.used])).toEqual([[B, true], [C, false], [A, true]]);
    expect(body.images[0]).toMatchObject({ url: url(B), size: 200 });
  });
  it("501 without the bucket, 500 on other errors", async () => {
    bucket.list.mockResolvedValueOnce({ data: null, error: MISSING });
    expect((await GET(get(), ctx())).status).toBe(501);
    vi.spyOn(console, "error").mockImplementation(() => {});
    bucket.list.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    expect((await GET(get(), ctx())).status).toBe(500);
  });
});

describe("DELETE refuses a photo that is still in use", () => {
  it("409 in_use when the draft or the published copy shows it", async () => {
    const P = "shop/0123456789abcdef.jpg";
    const u = `https://x.supabase.co/storage/v1/object/public/site-images/${P}`;
    vi.mocked(getSite).mockResolvedValueOnce({ slug: "shop", draft: {}, published: { blocks: [{ data: { image: u } }] } } as never);
    const res = await DELETE(del({ path: P }), ctx());
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "in_use" });
    expect(bucket.remove).not.toHaveBeenCalled();
  });
});

const PUB = (p: string) => `https://x.supabase.co/storage/v1/object/public/site-images/${p}`;

describe("DELETE: other sites and the editor's own history", () => {
  const P = "shop/0123456789abcdef.jpg";
  it("409 when another of the owner's sites (e.g. a duplicate) references the photo, draft or published", async () => {
    vi.mocked(listOwnerDocs).mockResolvedValueOnce([{ slug: "shop", draft: {}, published: null }, { slug: "copy", draft: { blocks: [{ data: { image: PUB(P) } }] }, published: null }]);
    expect((await DELETE(del({ path: P }), ctx())).status).toBe(409);
    vi.mocked(listOwnerDocs).mockResolvedValueOnce([{ slug: "copy", draft: {}, published: { blocks: [{ data: { image: PUB(P) } }] } }]);
    expect((await DELETE(del({ path: P }), ctx())).status).toBe(409);
    expect(bucket.remove).not.toHaveBeenCalled();
  });
  it("refuses (500) rather than deletes when the owner's sites cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(listOwnerDocs).mockRejectedValueOnce(new Error("db down"));
    expect((await DELETE(del({ path: P }), ctx())).status).toBe(500);
    expect(bucket.remove).not.toHaveBeenCalled();
  });
  it("409 when the editor's inUse list (live doc + undo/redo) names it; junk entries are ignored", async () => {
    const res = await DELETE(del({ path: P, inUse: [P] }), ctx());
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "in_use" });
    expect(bucket.remove).not.toHaveBeenCalled();
    for (const inUse of [["other/0123456789abcdef.jpg"], [123, null, {}], "shop/0123456789abcdef.jpg", null]) {
      expect((await DELETE(del({ path: P, inUse }), ctx())).status, JSON.stringify(inUse)).toBe(200);
    }
  });
  it("only the first 300 entries of inUse are looked at", async () => {
    const filler = Array.from({ length: 300 }, (_, i) => `shop/${i.toString(16).padStart(16, "0")}.jpg`);
    expect((await DELETE(del({ path: P, inUse: [...filler, P] }), ctx())).status).toBe(200);
  });
});

describe("GET marks photos another site uses", () => {
  it("used includes references from the owner's other sites; falls back to this site if they cannot be read", async () => {
    const A = "shop/aaaaaaaaaaaaaaaa.jpg";
    const files = [{ id: "1", name: "aaaaaaaaaaaaaaaa.jpg", created_at: null }];
    const get = () => new Request(`https://${HOST}/api/sites/shop/images`, { headers: { host: HOST } });
    vi.mocked(listOwnerDocs).mockResolvedValueOnce([{ slug: "copy", draft: { x: PUB(A) }, published: null }]);
    bucket.list.mockResolvedValueOnce({ data: files, error: null });
    expect((await (await GET(get(), ctx())).json()).images[0]).toMatchObject({ path: A, used: true });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(listOwnerDocs).mockRejectedValueOnce(new Error("db down"));
    bucket.list.mockResolvedValueOnce({ data: files, error: null });
    const res = await GET(get(), ctx());
    expect(res.status).toBe(200);
    expect((await res.json()).images[0]).toMatchObject({ path: A, used: false });
  });
});

describe("POST without Content-Length (chunked) and the quota race", () => {
  /** The multipart body of `fd`, streamed in `size`-byte chunks with no Content-Length; counts pulls. */
  async function chunked(fd: FormData, size = 16 * 1024, extra = 0) {
    const enc = new Response(fd);
    const type = enc.headers.get("content-type")!;
    const bytes = new Uint8Array(await enc.arrayBuffer());
    let at = 0;
    const stats = { pulls: 0, sent: 0 };
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        stats.pulls++;
        if (at < bytes.length) {
          const part = bytes.subarray(at, at + size);
          at += part.length;
          stats.sent += part.length;
          c.enqueue(part);
        } else if (extra > 0) {
          extra--;
          stats.sent += size;
          c.enqueue(new Uint8Array(size));
        } else c.close();
      },
    });
    const req = new Request(`https://${HOST}/api/sites/shop/images`, { method: "POST", body, headers: { origin: `https://${HOST}`, host: HOST, "content-type": type }, duplex: "half" } as RequestInit);
    expect(req.headers.get("content-length")).toBeNull();
    return { req, stats };
  }
  const form = (f: Blob) => {
    const fd = new FormData();
    fd.append("file", f);
    return fd;
  };
  it("a normal chunked upload still works", async () => {
    const { req } = await chunked(form(jpeg()), 4);
    expect((await POST(req, ctx())).status).toBe(201);
    expect(bucket.upload).toHaveBeenCalledTimes(1);
  });
  it("an endless chunked body is cut off at the cap (413), not buffered", async () => {
    // A small valid part followed by 1000 x 16 KB (~16 MB) of junk that never ends the multipart body.
    const { req, stats } = await chunked(form(jpeg()), 16 * 1024, 1000);
    const res = await POST(req, ctx());
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: "too_large" });
    expect(stats.sent).toBeLessThan(MAX_IMAGE_BYTES + 64 * 1024 + 64 * 1024);
    expect(bucket.upload).not.toHaveBeenCalled();
  });
  it("an over-size file in a chunked body is refused", async () => {
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
    big.set(JPEG);
    const { req } = await chunked(form(jpeg(big)));
    expect((await POST(req, ctx())).status).toBe(413);
    expect(bucket.upload).not.toHaveBeenCalled();
  });
  it("when a simultaneous upload won the last slot, the recount removes this file and answers quota", async () => {
    const files = (n: number) => ({ data: Array.from({ length: n }, (_, i) => ({ id: String(i), name: `${i}.jpg` })), error: null });
    bucket.list.mockResolvedValueOnce(files(MAX_SITE_IMAGES - 1)).mockResolvedValueOnce(files(MAX_SITE_IMAGES + 1));
    const res = await POST(post(jpeg()), ctx());
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "quota" });
    const path = bucket.upload.mock.calls[0][0];
    expect(bucket.remove).toHaveBeenCalledWith([path]);
  });
  it("exactly at the limit after upload is fine; a failed recount keeps the upload", async () => {
    const files = (n: number) => ({ data: Array.from({ length: n }, (_, i) => ({ id: String(i), name: `${i}.jpg` })), error: null });
    bucket.list.mockResolvedValueOnce(files(MAX_SITE_IMAGES - 1)).mockResolvedValueOnce(files(MAX_SITE_IMAGES));
    expect((await POST(post(jpeg()), ctx())).status).toBe(201);
    vi.spyOn(console, "error").mockImplementation(() => {});
    bucket.list.mockResolvedValueOnce(files(0)).mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    expect((await POST(post(jpeg()), ctx())).status).toBe(201);
    expect(bucket.remove).not.toHaveBeenCalled();
  });
});
