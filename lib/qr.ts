/*
 * Small dependency-free QR Code generator: byte mode, error correction level M,
 * versions 1 to 14 (up to 360 bytes), all 8 masks scored with the standard penalty rules.
 */

export type QrMatrix = boolean[][];
export interface QrResult {
  matrix: QrMatrix;
  version: number;
  mask: number;
  /** Final codewords (data + error correction, interleaved) as placed in the symbol. */
  codewords: number[];
}

/** Level M: [error-correction codewords per block, blocks in group 1, data per block in group 1, blocks in group 2]; group 2 blocks hold one more data codeword. */
const M_TABLE: Record<number, [number, number, number, number]> = {
  1: [10, 1, 16, 0], 2: [16, 1, 28, 0], 3: [26, 1, 44, 0], 4: [18, 2, 32, 0], 5: [24, 2, 43, 0],
  6: [16, 4, 27, 0], 7: [18, 4, 31, 0], 8: [22, 2, 38, 2], 9: [22, 3, 36, 2], 10: [26, 4, 43, 1],
  11: [30, 1, 50, 4], 12: [22, 6, 36, 2], 13: [22, 8, 37, 1], 14: [24, 4, 40, 5],
};
const ALIGN: Record<number, number[]> = {
  1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42],
  9: [6, 26, 46], 10: [6, 28, 50], 11: [6, 30, 54], 12: [6, 32, 58], 13: [6, 34, 62], 14: [6, 26, 46, 66],
};
export const QR_MAX_VERSION = 14;

const dataCapacity = (v: number) => {
  const [, n1, d1, n2] = M_TABLE[v];
  return n1 * d1 + n2 * (d1 + 1);
};
/** Most bytes a symbol can hold (version 14, level M). */
export const QR_MAX_BYTES = dataCapacity(QR_MAX_VERSION) - 3;

// GF(256) with the QR polynomial 0x11D.
const EXP: number[] = [];
const LOG: number[] = new Array(256).fill(0);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const gfMul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

/** Generator polynomial of the given degree, highest term first without the leading 1. */
function generator(degree: number): number[] {
  let g = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) {
      next[j] ^= g[j];
      next[j + 1] ^= gfMul(g[j], EXP[i]);
    }
    g = next;
  }
  return g.slice(1);
}

/** Reed-Solomon remainder of `data` for `degree` error-correction codewords. */
export function rsRemainder(data: number[], degree: number): number[] {
  const gen = generator(degree);
  const rem = new Array(degree).fill(0);
  for (const b of data) {
    const f = b ^ (rem.shift() as number);
    rem.push(0);
    for (let i = 0; i < degree; i++) rem[i] ^= gfMul(gen[i], f);
  }
  return rem;
}

const utf8 = (s: string): number[] => Array.from(new TextEncoder().encode(s));

function buildCodewords(bytes: number[], version: number): number[] {
  const [ecLen, n1, d1, n2] = M_TABLE[version];
  const cap = dataCapacity(version);
  const bits: number[] = [];
  const put = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  put(0b0100, 4);
  put(bytes.length, version >= 10 ? 16 : 8);
  for (const b of bytes) put(b, 8);
  put(0, Math.min(4, cap * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xec; data.length < cap; pad ^= 0xec ^ 0x11) data.push(pad);

  const blocks: { data: number[]; ec: number[] }[] = [];
  let at = 0;
  for (let i = 0; i < n1 + n2; i++) {
    const len = i < n1 ? d1 : d1 + 1;
    const d = data.slice(at, at + len);
    at += len;
    blocks.push({ data: d, ec: rsRemainder(d, ecLen) });
  }
  const out: number[] = [];
  for (let i = 0; i <= d1; i++) for (const b of blocks) if (i < b.data.length) out.push(b.data[i]);
  for (let i = 0; i < ecLen; i++) for (const b of blocks) out.push(b.ec[i]);
  return out;
}

const sizeOf = (v: number) => 17 + 4 * v;

function bch(value: number, poly: number, polyBits: number, dataBits: number): number {
  let r = value << (polyBits);
  const top = polyBits + dataBits - 1;
  for (let i = top; i >= polyBits; i--) if ((r >>> i) & 1) r ^= poly << (i - polyBits);
  return (value << polyBits) | r;
}
/** 15-bit format information for level M (bits 00) and a mask, already XORed with 0x5412. */
export const formatBits = (mask: number) => bch(mask, 0x537, 10, 5) ^ 0x5412;
/** 18-bit version information (versions 7 and up). */
export const versionBits = (version: number) => bch(version, 0x1f25, 12, 6);

interface Grid {
  m: boolean[][];
  fn: boolean[][];
}

function drawFunctionPatterns(v: number): Grid {
  const n = sizeOf(v);
  const m = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const fn = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const set = (x: number, y: number, dark: boolean) => {
    m[y][x] = dark;
    fn[y][x] = true;
  };
  for (let i = 0; i < n; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        set(x, y, d !== 2 && d !== 4);
      }
  };
  finder(3, 3);
  finder(n - 4, 3);
  finder(3, n - 4);
  const pos = ALIGN[v];
  for (let i = 0; i < pos.length; i++)
    for (let j = 0; j < pos.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) set(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  drawFormat(m, fn, n, 0);
  if (v >= 7) {
    const bits = versionBits(v);
    for (let i = 0; i < 18; i++) {
      const bit = ((bits >>> i) & 1) === 1;
      const a = n - 11 + (i % 3), b = Math.floor(i / 3);
      set(a, b, bit);
      set(b, a, bit);
    }
  }
  return { m, fn };
}

function drawFormat(m: boolean[][], fn: boolean[][], n: number, mask: number) {
  const bits = formatBits(mask);
  const bit = (i: number) => ((bits >>> i) & 1) === 1;
  const set = (x: number, y: number, d: boolean) => {
    m[y][x] = d;
    fn[y][x] = true;
  };
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6));
  set(8, 8, bit(7));
  set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
  set(8, n - 8, true); // the always-dark module
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Zig-zag order of data module positions (right to left, in column pairs, skipping the timing column). */
function dataPositions(g: Grid, n: number): [number, number][] {
  const out: [number, number][] = [];
  let upward = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < n; k++) {
      const y = upward ? n - 1 - k : k;
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        if (!g.fn[y][x]) out.push([x, y]);
      }
    }
    upward = !upward;
  }
  return out;
}

function penalty(m: boolean[][], n: number): number {
  let score = 0;
  const lines: boolean[][] = [];
  for (let i = 0; i < n; i++) {
    lines.push(m[i]);
    lines.push(m.map((row) => row[i]));
  }
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= n; i++) {
      if (i < n && line[i] === line[i - 1]) run++;
      else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    // 1:1:3:1:1 finder-like pattern with four light modules on either side
    for (let i = 0; i + 11 <= n; i++) {
      const w = (a: number[]) => a.every((v, k) => line[i + k] === (v === 1));
      if (w([1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0]) || w([0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1])) score += 40;
    }
  }
  for (let y = 0; y < n - 1; y++)
    for (let x = 0; x < n - 1; x++) if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) score += 3;
  let dark = 0;
  for (const row of m) for (const c of row) if (c) dark++;
  const k = Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1;
  return score + Math.max(0, k) * 10;
}

/** Encodes text (UTF-8, byte mode, level M) into a QR symbol. Throws if it does not fit version 14. */
export function encodeQr(text: string): QrResult {
  const bytes = utf8(text);
  let version = 0;
  for (let v = 1; v <= QR_MAX_VERSION; v++) {
    const need = 4 + (v >= 10 ? 16 : 8) + bytes.length * 8;
    if (need <= dataCapacity(v) * 8) {
      version = v;
      break;
    }
  }
  if (!version) throw new RangeError("QR payload too long");
  const codewords = buildCodewords(bytes, version);
  const n = sizeOf(version);
  const base = drawFunctionPatterns(version);
  const pos = dataPositions(base, n);
  const total = codewords.length * 8;
  let best: { m: boolean[][]; mask: number; score: number } | null = null;
  for (let mask = 0; mask < 8; mask++) {
    const m = base.m.map((r) => r.slice());
    const fn = base.fn.map((r) => r.slice());
    pos.forEach(([x, y], i) => {
      const bit = i < total ? ((codewords[i >> 3] >>> (7 - (i & 7))) & 1) === 1 : false;
      m[y][x] = bit !== MASKS[mask](x, y);
    });
    drawFormat(m, fn, n, mask);
    const score = penalty(m, n);
    if (!best || score < best.score) best = { m, mask, score };
  }
  return { matrix: best!.m, version, mask: best!.mask, codewords };
}

export const qrMatrix = (text: string): QrMatrix => encodeQr(text).matrix;

export interface QrSvgOptions {
  /** Rendered width and height in px (default: 4 px per module). */
  size?: number;
  /** Quiet zone in modules (default 4, the minimum the standard asks for). */
  margin?: number;
  dark?: string;
  light?: string;
}

/** SVG path data (module squares merged into horizontal runs) plus viewBox size, for rendering in JSX. */
export function qrPath(matrix: QrMatrix, margin = 4): { d: string; box: number } {
  const n = matrix.length;
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!matrix[y][x]) continue;
      let w = 1;
      while (x + w < n && matrix[y][x + w]) w++;
      d += `M${x + margin} ${y + margin}h${w}v1h${-w}z`;
      x += w - 1;
    }
  }
  return { d, box: n + margin * 2 };
}

export function qrSvg(matrix: QrMatrix, opts: QrSvgOptions = {}): string {
  const margin = opts.margin ?? 4;
  const { d, box } = qrPath(matrix, margin);
  const size = opts.size ?? box * 4;
  const dark = opts.dark ?? "#000000";
  const light = opts.light ?? "#ffffff";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${box} ${box}" shape-rendering="crispEdges">` +
    `<rect width="${box}" height="${box}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`
  );
}
