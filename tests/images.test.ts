import { describe, expect, it, vi } from "vitest";
import {
  checkImage,
  fitWithin,
  isBucketMissing,
  isSitePath,
  looksLikeMarkup,
  MAX_IMAGE_BYTES,
  newImagePath,
  sniffImage,
  listSiteImages,
  purgeSiteImages,
  purgeUnusedImages,
  clientInUse,
  editorInUse,
  readCapped,
  MAX_CLIENT_PATHS,
  usedImagePaths,
  uploadError,
} from "@/lib/images";
import { safeUrl } from "@/lib/validate";

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? Array.from(p, (c) => c.charCodeAt(0)) : p)));
const JPEG = bytes([0xff, 0xd8, 0xff, 0xe0, 0, 0x10], "JFIF", [0, 1, 2, 3]);
const PNG = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], "IHDR");
const WEBP = bytes("RIFF", [0x24, 0, 0, 0], "WEBPVP8 ");

describe("sniffImage", () => {
  it("recognises JPEG, PNG and WebP by their first bytes", () => {
    expect(sniffImage(JPEG)).toBe("image/jpeg");
    expect(sniffImage(PNG)).toBe("image/png");
    expect(sniffImage(WEBP)).toBe("image/webp");
  });
  it("rejects SVG, GIF, HTML, other RIFF files, and truncated headers", () => {
    expect(sniffImage(bytes('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    expect(sniffImage(bytes('<?xml version="1.0"?><svg/>'))).toBeNull();
    expect(sniffImage(bytes("GIF89a", [1, 0, 1, 0]))).toBeNull();
    expect(sniffImage(bytes("<!doctype html><script>alert(1)</script>"))).toBeNull();
    expect(sniffImage(bytes("RIFF", [0, 0, 0, 0], "WAVEfmt "))).toBeNull();
    expect(sniffImage(bytes([0xff, 0xd8]))).toBeNull();
    expect(sniffImage(bytes([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(sniffImage(new Uint8Array())).toBeNull();
  });
});

describe("checkImage", () => {
  it("accepts a file whose declared type matches its bytes", () => {
    expect(checkImage(JPEG, "image/jpeg")).toEqual({ ok: true, type: "image/jpeg" });
    expect(checkImage(WEBP, "image/webp")).toEqual({ ok: true, type: "image/webp" });
  });
  it("rejects a declared type that disagrees with the bytes", () => {
    expect(checkImage(PNG, "image/jpeg")).toEqual({ ok: false, error: "type" });
    expect(checkImage(JPEG, "image/svg+xml")).toEqual({ ok: false, error: "type" });
    expect(checkImage(JPEG, "")).toEqual({ ok: false, error: "type" });
  });
  it("rejects image/HTML and image/SVG polyglots", () => {
    expect(checkImage(bytes([0xff, 0xd8, 0xff, 0xfe], "<html><script>alert(1)</script>"), "image/jpeg").ok).toBe(false);
    expect(checkImage(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "< svg onload=x>"), "image/png").ok).toBe(false);
    expect(looksLikeMarkup(JPEG)).toBe(false);
  });
  it("rejects empty and oversized files", () => {
    expect(checkImage(new Uint8Array(), "image/jpeg")).toEqual({ ok: false, error: "empty" });
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
    big.set(JPEG);
    expect(checkImage(big, "image/jpeg")).toEqual({ ok: false, error: "too_large" });
    const edge = new Uint8Array(MAX_IMAGE_BYTES);
    edge.set(JPEG);
    expect(checkImage(edge, "image/jpeg").ok).toBe(true);
  });
});

describe("paths", () => {
  it("builds <slug>/<16 hex>.<ext>, never from the file name", () => {
    expect(newImagePath("shop", "image/png", new Uint8Array([0, 1, 2, 0xab, 4, 5, 6, 0xff]))).toBe("shop/000102ab040506ff.png");
    expect(newImagePath("shop", "image/jpeg")).toMatch(/^shop\/[0-9a-f]{16}\.jpg$/);
    expect(newImagePath("shop", "image/webp")).not.toBe(newImagePath("shop", "image/webp"));
  });
  it("isSitePath accepts only this site's generated names", () => {
    expect(isSitePath("shop/0123456789abcdef.jpg", "shop")).toBe(true);
    expect(isSitePath("shop/0123456789abcdef.webp", "shop")).toBe(true);
    for (const bad of [
      "other/0123456789abcdef.jpg",
      "shop/../other/0123456789abcdef.jpg",
      "shop/0123456789abcdef.svg",
      "shop/0123456789ABCDEF.jpg",
      "shop/0123456789abcde.jpg",
      "shop/sub/0123456789abcdef.jpg",
      "/shop/0123456789abcdef.jpg",
      "shop/0123456789abcdef.jpg\n",
      "shop%2F0123456789abcdef.jpg",
      "",
      null,
      42,
      ["shop/0123456789abcdef.jpg"],
    ]) expect(isSitePath(bad, "shop"), String(bad)).toBe(false);
  });
});

describe("misc", () => {
  it("isBucketMissing", () => {
    expect(isBucketMissing({ message: "Bucket not found", statusCode: "404" })).toBe(true);
    expect(isBucketMissing({ code: "NoSuchBucket", message: "x" })).toBe(true);
    expect(isBucketMissing({ message: "new row violates row-level security policy" })).toBe(false);
    expect(isBucketMissing(null)).toBe(false);
  });
  it("fitWithin keeps the ratio and never enlarges", () => {
    expect(fitWithin(4032, 3024)).toEqual({ w: 1600, h: 1200 });
    expect(fitWithin(3024, 4032)).toEqual({ w: 1200, h: 1600 });
    expect(fitWithin(800, 600)).toEqual({ w: 800, h: 600 });
    expect(fitWithin(0, 10)).toEqual({ w: 0, h: 0 });
  });
  it("uploadError maps route replies", () => {
    expect(uploadError(501, { error: "storage_off" })).toBe("storage_off");
    expect(uploadError(401, { error: "auth" })).toBe("auth");
    expect(uploadError(413, null)).toBe("too_large");
    expect(uploadError(415, { error: "type" })).toBe("type");
    expect(uploadError(409, { error: "quota" })).toBe("quota");
    expect(uploadError(429, {})).toBe("busy");
    expect(uploadError(0, null)).toBe("failed");
    expect(uploadError(500, { error: "failed" })).toBe("failed");
  });
  it("safeUrl keeps a Supabase public URL", () => {
    const u = "https://abcd1234.supabase.co/storage/v1/object/public/site-images/shop/0123456789abcdef.jpg";
    expect(safeUrl(u)).toBe(u);
  });
});

const URL_OF = (p: string) => `https://abc.supabase.co/storage/v1/object/public/site-images/${p}`;

describe("usedImagePaths", () => {
  it("finds the bucket's public URLs anywhere in a doc", () => {
    const doc = {
      blocks: [
        { data: { image: URL_OF("shop/0123456789abcdef.jpg"), items: [{ logo: URL_OF("shop/aaaaaaaaaaaaaaaa.png") }, { nested: { deep: [URL_OF("shop/bbbbbbbbbbbbbbbb.webp")] } }] } },
      ],
      note: { en: `see ${URL_OF("shop/cccccccccccccccc.jpg")}?v=2 for more`, zh: "" },
    };
    expect([...usedImagePaths(doc)].sort()).toEqual(["shop/0123456789abcdef.jpg", "shop/aaaaaaaaaaaaaaaa.png", "shop/bbbbbbbbbbbbbbbb.webp", "shop/cccccccccccccccc.jpg"]);
  });
  it("ignores other buckets, other hosts' paths, malformed names, and non-docs", () => {
    expect(usedImagePaths({ a: "https://abc.supabase.co/storage/v1/object/public/other/shop/0123456789abcdef.jpg", b: "https://x.test/shop/0123456789abcdef.jpg", c: URL_OF("shop/short.jpg"), d: URL_OF("shop/0123456789abcdef.gif") }).size).toBe(0);
    for (const v of [null, undefined, 5, "", [], {}]) expect(usedImagePaths(v).size).toBe(0);
  });
  it("counts a photo once however often it is used", () => {
    const u = URL_OF("shop/0123456789abcdef.jpg");
    expect(usedImagePaths({ draft: [u, u], published: u }).size).toBe(1);
  });
  it("survives a circular value", () => {
    const o: Record<string, unknown> = {};
    o.self = o;
    expect(usedImagePaths(o).size).toBe(0);
  });
});

const files = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ id: String(from + i), name: `${from + i}.jpg` }));
function fakeBucket(total: number) {
  const all = files(total);
  return {
    list: vi.fn(async (_p: string, o: { limit: number; offset: number }) => ({ data: all.slice(o.offset, o.offset + o.limit), error: null })),
    remove: vi.fn(async (paths: string[]): Promise<{ data: { name: string }[] | null; error: { message?: string } | null }> => ({ data: paths.map((name) => ({ name })), error: null })),
  };
}

describe("listSiteImages / purgeSiteImages", () => {
  it("reads every page", async () => {
    const b = fakeBucket(250);
    expect((await listSiteImages(b, "shop")).length).toBe(250);
    expect(b.list.mock.calls.map((c) => c[1].offset)).toEqual([0, 100, 200]);
  });
  it("stops after an exact multiple of the page size", async () => {
    const b = fakeBucket(100);
    expect((await listSiteImages(b, "shop")).length).toBe(100);
    expect(b.list).toHaveBeenCalledTimes(2);
  });
  it("throws the storage error", async () => {
    await expect(listSiteImages({ list: async () => ({ data: null, error: { message: "boom" } }) }, "shop")).rejects.toMatchObject({ message: "boom" });
  });
  it("purge removes everything in batches of 100", async () => {
    const b = fakeBucket(230);
    expect(await purgeSiteImages(b, "shop")).toBe(230);
    expect(b.remove.mock.calls.map((c) => c[0].length)).toEqual([100, 100, 30]);
    expect(b.remove.mock.calls[0][0][0]).toBe("shop/0.jpg");
  });
  it("purge never throws: logs a failure, skips a missing bucket silently", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const b = fakeBucket(5);
    b.remove.mockResolvedValueOnce({ data: null, error: { message: "denied" } });
    expect(await purgeSiteImages(b, "shop")).toBe(0);
    expect(err).toHaveBeenCalledTimes(1);
    err.mockClear();
    const gone = { list: async () => ({ data: null, error: { message: "Bucket not found" } }), remove: vi.fn() };
    expect(await purgeSiteImages(gone, "shop")).toBe(0);
    expect(gone.remove).not.toHaveBeenCalled();
    expect(err).not.toHaveBeenCalled();
    err.mockRestore();
  });
});

describe("purgeUnusedImages", () => {
  it("leaves paths in `keep` in place and reports how many", async () => {
    const b = fakeBucket(5);
    expect(await purgeUnusedImages(b, "shop", new Set(["shop/1.jpg", "shop/3.jpg", "other/1.jpg"]))).toEqual({ removed: 3, kept: 2 });
    expect(b.remove).toHaveBeenCalledWith(["shop/0.jpg", "shop/2.jpg", "shop/4.jpg"]);
  });
  it("removes nothing when everything is kept", async () => {
    const b = fakeBucket(2);
    expect(await purgeUnusedImages(b, "shop", new Set(["shop/0.jpg", "shop/1.jpg"]))).toEqual({ removed: 0, kept: 2 });
    expect(b.remove).not.toHaveBeenCalled();
  });
});

describe("clientInUse / editorInUse", () => {
  const P = "shop/0123456789abcdef.jpg";
  const url = (p: string) => `https://x.supabase.co/storage/v1/object/public/site-images/${p}`;
  it("server side keeps only this folder's well-formed paths, capped", () => {
    expect([...clientInUse([P, "other/0123456789abcdef.jpg", "shop/../x", 5, null], "shop")]).toEqual([P]);
    expect(clientInUse("nope", "shop").size).toBe(0);
    const many = Array.from({ length: MAX_CLIENT_PATHS + 10 }, (_, i) => `shop/${i.toString(16).padStart(16, "0")}.jpg`);
    expect(clientInUse(many, "shop").size).toBe(MAX_CLIENT_PATHS);
  });
  it("editor side collects this folder's paths from every doc, deduplicated", () => {
    const docs = [{ a: url(P) }, { b: [url(P), url("other/aaaaaaaaaaaaaaaa.png")] }, null];
    expect(editorInUse(docs, "shop")).toEqual([P]);
  });
});

describe("readCapped", () => {
  const stream = (chunks: number[], onPull?: () => void) => {
    let i = 0;
    return new ReadableStream<Uint8Array>({
      pull(c) {
        onPull?.();
        if (i < chunks.length) c.enqueue(new Uint8Array(chunks[i++]).fill(7));
        else c.close();
      },
    });
  };
  it("returns the whole body when it fits", async () => {
    const out = await readCapped(stream([3, 4]), 7);
    expect(out?.length).toBe(7);
    expect(out?.[6]).toBe(7);
    expect((await readCapped(null, 10))?.length).toBe(0);
  });
  it("gives up (null) once past the limit and stops pulling", async () => {
    let pulls = 0;
    expect(await readCapped(stream(Array(1000).fill(10), () => pulls++), 25)).toBeNull();
    expect(pulls).toBeLessThan(10);
  });
});
