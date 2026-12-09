import { describe, expect, it } from "vitest";
import {
  checkImage,
  fitWithin,
  isBucketMissing,
  isSitePath,
  looksLikeMarkup,
  MAX_IMAGE_BYTES,
  newImagePath,
  sniffImage,
  slugFromPath,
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
  it("slugFromPath reads the editor URL", () => {
    expect(slugFromPath("/builder/tembusu")).toBe("tembusu");
    expect(slugFromPath("/builder/tembusu/enquiries")).toBe("tembusu");
    expect(slugFromPath("/zzpreview/builder")).toBeNull();
    expect(slugFromPath("/builder/../x")).toBeNull();
    expect(slugFromPath(null)).toBeNull();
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
