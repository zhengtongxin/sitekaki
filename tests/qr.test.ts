import { describe, expect, it } from "vitest";
import { encodeQr, formatBits, qrSvg, rsRemainder, versionBits, QR_MAX_BYTES } from "@/lib/qr";

const URLS = [
  "https://a.co/",
  "https://cafe-bunga.sitekaki.com/",
  "https://warung-pak-din.sitekaki.com/?lang=zh",
  "https://sitekaki.vercel.app/s/%E5%B0%8F%E5%90%89%E8%8C%B6%E9%A4%90%E5%AE%A4/%E8%8F%9C%E5%8D%95",
  "https://example.com/" + "abcdefghij".repeat(10),
  "https://example.com/" + "x".repeat(250),
  "扫码访问我们的网站 https://sitekaki.com/",
];

const EC_M = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24];

function gfPow(a: number, e: number) {
  let r = 1;
  for (let i = 0; i < e; i++) r = mul(r, a);
  return r;
}
function mul(a: number, b: number) {
  let r = 0;
  while (b) {
    if (b & 1) r ^= a;
    a <<= 1;
    if (a & 0x100) a ^= 0x11d;
    b >>= 1;
  }
  return r;
}

describe("qr", () => {
  it("places finder, timing and format patterns", () => {
    for (const u of URLS) {
      const { matrix: m, version } = encodeQr(u);
      const n = 17 + 4 * version;
      expect(m.length).toBe(n);
      for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
        for (let dy = -3; dy <= 3; dy++)
          for (let dx = -3; dx <= 3; dx++) expect(m[cy + dy][cx + dx]).toBe(Math.max(Math.abs(dx), Math.abs(dy)) !== 2);
      }
      for (let i = 8; i < n - 8; i++) {
        expect(m[6][i]).toBe(i % 2 === 0);
        expect(m[i][6]).toBe(i % 2 === 0);
      }
      expect(m[n - 8][8]).toBe(true);
    }
  });

  it("encodes level M and the chosen mask in both copies of the format bits", () => {
    for (const u of URLS) {
      const { matrix: m, mask, version } = encodeQr(u);
      const n = 17 + 4 * version;
      let a = 0;
      const posA: [number, number][] = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
      posA.forEach(([x, y], i) => { if (m[y][x]) a |= 1 << i; });
      let b = 0;
      for (let i = 0; i < 8; i++) if (m[8][n - 1 - i]) b |= 1 << i;
      for (let i = 8; i < 15; i++) if (m[n - 15 + i][8]) b |= 1 << i;
      expect(a).toBe(formatBits(mask));
      expect(b).toBe(formatBits(mask));
      const data = (a ^ 0x5412) >> 10;
      expect(data >> 3).toBe(0); // level M
      expect(data & 7).toBe(mask);
    }
  });

  it("matches known format and version words", () => {
    expect(formatBits(0)).toBe(0b101010000010010); // M, mask 0
    expect(formatBits(5)).toBe(0b100000011001110); // M, mask 5
    expect(versionBits(7)).toBe(0x07c94);
    expect(versionBits(10)).toBe(0x0a4d3);
  });

  it("has zero Reed-Solomon syndromes in every block", () => {
    for (const u of URLS) {
      const { codewords, version } = encodeQr(u);
      const ec = EC_M[version - 1];
      // Blocks are interleaved; rebuild them from the table shape.
      const total = codewords.length;
      const blocks = totalBlocks(version);
      const dataTotal = total - ec * blocks.length;
      const out: number[][] = blocks.map(() => []);
      let at = 0;
      for (let i = 0; i <= Math.max(...blocks); i++) blocks.forEach((len, bi) => { if (i < len) out[bi].push(codewords[at++]); });
      expect(at).toBe(dataTotal);
      for (let i = 0; i < ec; i++) blocks.forEach((_, bi) => out[bi].push(codewords[at++]));
      for (const blk of out) for (let r = 0; r < ec; r++) {
        let s = 0;
        blk.forEach((c, k) => { s ^= mul(c, gfPow(gfPow(2, r), blk.length - 1 - k)); });
        expect(s).toBe(0);
      }
    }
  });

  it("round-trips the payload by reading the symbol back", () => {
    for (const u of URLS) {
      const { matrix, version, mask, codewords } = encodeQr(u);
      expect(readBack(matrix, version, mask, codewords.length)).toEqual(codewords);
      const dataLen = codewords.length - EC_M[version - 1] * totalBlocks(version).length;
      const data = deinterleaveData(codewords, version);
      expect(data.length).toBe(dataLen);
      const bits = data.map((b) => b.toString(2).padStart(8, "0")).join("");
      expect(bits.slice(0, 4)).toBe("0100");
      const cc = version >= 10 ? 16 : 8;
      const len = parseInt(bits.slice(4, 4 + cc), 2);
      const bytes = Uint8Array.from({ length: len }, (_, i) => parseInt(bits.slice(4 + cc + i * 8, 12 + cc + i * 8), 2));
      expect(new TextDecoder().decode(bytes)).toBe(u);
    }
  });

  it("includes version information from version 7 and picks versions by length", () => {
    expect(encodeQr("a".repeat(14)).version).toBe(1);
    expect(encodeQr("a".repeat(15)).version).toBe(2);
    const big = encodeQr("a".repeat(150));
    expect(big.version).toBeGreaterThanOrEqual(7);
    const n = 17 + 4 * big.version;
    let bits = 0;
    for (let i = 0; i < 18; i++) if (big.matrix[Math.floor(i / 3)][n - 11 + (i % 3)]) bits |= 1 << i;
    expect(bits).toBe(versionBits(big.version));
    expect(() => encodeQr("a".repeat(QR_MAX_BYTES + 1))).toThrow();
    expect(encodeQr("a".repeat(QR_MAX_BYTES)).version).toBe(14);
  });

  it("renders an SVG", () => {
    const svg = qrSvg(encodeQr("https://a.co/").matrix, { size: 200, margin: 4, dark: "#111", light: "#fff" });
    expect(svg).toContain('width="200"');
    expect(svg).toContain('viewBox="0 0 29 29"');
    expect(rsRemainder([32, 65, 205, 69, 41, 220, 46, 128, 236], 17)).toEqual([42, 159, 74, 221, 244, 169, 239, 150, 138, 70, 237, 85, 224, 96, 74, 219, 61]);
  });
});

const TABLE: Record<number, [number, number, number]> = {
  1: [1, 16, 0], 2: [1, 28, 0], 3: [1, 44, 0], 4: [2, 32, 0], 5: [2, 43, 0], 6: [4, 27, 0], 7: [4, 31, 0], 8: [2, 38, 2],
  9: [3, 36, 2], 10: [4, 43, 1], 11: [1, 50, 4], 12: [6, 36, 2], 13: [8, 37, 1], 14: [4, 40, 5],
};
function totalBlocks(v: number): number[] {
  const [n1, d1, n2] = TABLE[v];
  return [...Array(n1).fill(d1), ...Array(n2).fill(d1 + 1)];
}
function deinterleaveData(cw: number[], v: number): number[] {
  const lens = totalBlocks(v);
  const out: number[][] = lens.map(() => []);
  let at = 0;
  for (let i = 0; i <= Math.max(...lens); i++) lens.forEach((l, bi) => { if (i < l) out[bi].push(cw[at++]); });
  return out.flat();
}

/** Independent reader: skips function modules by rebuilding them from the spec, unmasks, collects codewords. */
function readBack(m: boolean[][], v: number, mask: number, count: number): number[] {
  const n = 17 + 4 * v;
  const fn = Array.from({ length: n }, () => new Array(n).fill(false));
  const mark = (x0: number, y0: number, w: number, h: number) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < n && y < n) fn[y][x] = true; };
  mark(0, 0, 9, 9); mark(n - 8, 0, 8, 9); mark(0, n - 8, 9, 8);
  mark(6, 0, 1, n); mark(0, 6, n, 1);
  const al: Record<number, number[]> = { 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50], 11: [6, 30, 54], 12: [6, 32, 58], 13: [6, 34, 62], 14: [6, 26, 46, 66] };
  const p = al[v] ?? [];
  p.forEach((a, i) => p.forEach((b, j) => { if ((i === 0 && j === 0) || (i === 0 && j === p.length - 1) || (i === p.length - 1 && j === 0)) return; mark(a - 2, b - 2, 5, 5); }));
  if (v >= 7) { mark(n - 11, 0, 3, 6); mark(0, n - 11, 6, 3); }
  const f = [(x: number, y: number) => (x + y) % 2 === 0, (_x: number, y: number) => y % 2 === 0, (x: number) => x % 3 === 0, (x: number, y: number) => (x + y) % 3 === 0,
    (x: number, y: number) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (x: number, y: number) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x: number, y: number) => ((((x + y) % 2) + ((x * y) % 3)) % 2) === 0][mask];
  const bits: number[] = [];
  let upward = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let k = 0; k < n; k++) {
      const y = upward ? n - 1 - k : k;
      for (const x of [col, col - 1]) if (!fn[y][x]) bits.push(m[y][x] !== f(x, y) ? 1 : 0);
    }
    upward = !upward;
  }
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(parseInt(bits.slice(i * 8, i * 8 + 8).join(""), 2));
  return out;
}
