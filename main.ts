// The world in one day — Thursday 3 December 2026.
// A newspaper front page drawn from scratch in code: its own stroke font, its own
// vector pictures and its own PNG writer. Node 22, standard library only, no network.
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Writes entry.png (1024x1024, deterministic: two runs are byte-identical).

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------- canvas

const W = 1024;
const H = 1024;
const PAPER = [247, 243, 232];
const INK = [24, 24, 22];
const RED = [176, 30, 36];
const BLUE = [31, 68, 120];
const GOLD = [176, 132, 40];
const GREY = [110, 106, 96];
const SEA = [44, 96, 120];

const px = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  px[i * 3] = PAPER[0];
  px[i * 3 + 1] = PAPER[1];
  px[i * 3 + 2] = PAPER[2];
}

function dot(x: number, y: number, c: number[]): void {
  const xi = Math.round(x);
  const yi = Math.round(y);
  if (xi < 0 || yi < 0 || xi >= W || yi >= H) return;
  const o = (yi * W + xi) * 3;
  px[o] = c[0];
  px[o + 1] = c[1];
  px[o + 2] = c[2];
}

function stamp(cx: number, cy: number, r: number, c: number[]): void {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r + 0.5) dot(x, y, c);
    }
  }
}

function line(x0: number, y0: number, x1: number, y1: number, w: number, c: number[]): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    stamp(x0 + dx * t, y0 + dy * t, w / 2, c);
  }
}

function rect(x: number, y: number, w: number, h: number, c: number[]): void {
  for (let yy = Math.round(y); yy < Math.round(y + h); yy++) {
    for (let xx = Math.round(x); xx < Math.round(x + w); xx++) dot(xx, yy, c);
  }
}

function frame(x: number, y: number, w: number, h: number, c: number[], t = 2): void {
  rect(x, y, w, t, c);
  rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c);
  rect(x + w - t, y, t, h, c);
}

function poly(points: [number, number][], w: number, c: number[], close = false): void {
  for (let i = 0; i + 1 < points.length; i++) {
    line(points[i]![0], points[i]![1], points[i + 1]![0], points[i + 1]![1], w, c);
  }
  if (close && points.length > 2) {
    line(points[points.length - 1]![0], points[points.length - 1]![1], points[0]![0], points[0]![1], w, c);
  }
}

function fillPoly(points: [number, number][], c: number[]): void {
  // Scanline fill of a simple polygon.
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of points) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const [x0, y0] = points[i]!;
      const [x1, y1] = points[(i + 1) % points.length]!;
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      }
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      for (let x = Math.ceil(xs[i]!); x <= Math.floor(xs[i + 1]!); x++) dot(x, y, c);
    }
  }
}

// ---------------------------------------------------------------- stroke font
// One-stroke capitals on a 5-wide, 7-tall grid. Each glyph is a list of strokes;
// each stroke is a list of [x, y] grid points. Rendered at any scale.

type Stroke = [number, number][];
const FONT: Record<string, Stroke[]> = {
  A: [[[0, 6], [2, 0], [4, 6]], [[1, 4], [3, 4]]],
  B: [[[0, 0], [0, 6]], [[0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]], [[0, 3], [3, 3], [4, 4], [4, 5], [3, 6], [0, 6]]],
  C: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5]]],
  D: [[[0, 0], [0, 6], [2, 6], [4, 4], [4, 2], [2, 0], [0, 0]]],
  E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]],
  F: [[[0, 6], [0, 0], [4, 0]], [[0, 3], [3, 3]]],
  G: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3], [2, 3]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
  I: [[[2, 0], [2, 6]], [[0, 0], [4, 0]], [[0, 6], [4, 6]]],
  J: [[[4, 0], [4, 5], [3, 6], [1, 6], [0, 5]]],
  K: [[[0, 0], [0, 6]], [[4, 0], [0, 3], [4, 6]]],
  L: [[[0, 0], [0, 6], [4, 6]]],
  M: [[[0, 6], [0, 0], [2, 3], [4, 0], [4, 6]]],
  N: [[[0, 6], [0, 0], [4, 6], [4, 0]]],
  O: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]]],
  P: [[[0, 0], [0, 6]], [[0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]]],
  Q: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]], [[3, 5], [4, 6]]],
  R: [[[0, 0], [0, 6]], [[0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]], [[2, 3], [4, 6]]],
  S: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 2], [1, 3], [3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
  T: [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
  U: [[[0, 0], [0, 5], [1, 6], [3, 6], [4, 5], [4, 0]]],
  V: [[[0, 0], [2, 6], [4, 0]]],
  W: [[[0, 0], [1, 6], [2, 3], [3, 6], [4, 0]]],
  X: [[[0, 0], [4, 6]], [[4, 0], [0, 6]]],
  Y: [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
  Z: [[[0, 0], [4, 0], [0, 6], [4, 6]]],
  '0': [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]], [[1, 2], [3, 4]]],
  '1': [[[1, 0], [2, 0], [2, 6]], [[0, 6], [4, 6]]],
  '2': [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 3], [0, 6], [4, 6]]],
  '3': [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 3], [3, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
  '4': [[[0, 0], [0, 3], [4, 3]], [[3, 0], [3, 6]]],
  '5': [[[4, 0], [0, 0], [0, 3], [3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
  '6': [[[4, 1], [3, 0], [1, 0], [0, 2], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3], [1, 3]]],
  '7': [[[0, 0], [4, 0], [2, 6]]],
  '8': [[[1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1, 3], [0, 2], [0, 1], [1, 0]], [[1, 3], [3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3]]],
  '9': [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0], [0, 1], [0, 3], [3, 3]]],
  '.': [[[2, 6], [2, 6]]],
  ',': [[[2, 5], [1, 6]]],
  ':': [[[2, 2], [2, 2]], [[2, 5], [2, 5]]],
  ';': [[[2, 2], [2, 2]], [[2, 5], [1, 6]]],
  "'": [[[2, 0], [2, 2]]],
  '"': [[[1, 0], [1, 2]], [[3, 0], [3, 2]]],
  '-': [[[0, 3], [4, 3]]],
  '(': [[[3, 0], [2, 1], [2, 5], [3, 6]]],
  ')': [[[1, 0], [2, 1], [2, 5], [1, 6]]],
  '/': [[[4, 0], [0, 6]]],
  '!': [[[2, 0], [2, 4]], [[2, 6], [2, 6]]],
  '?': [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 3], [3, 4], [2, 4]], [[2, 6], [2, 6]]],
  '+': [[[2, 1], [2, 5]], [[0, 3], [4, 3]]],
  '$': [[[3, 0], [1, 0], [0, 1], [0, 3], [1, 4], [3, 4], [4, 5], [4, 6], [3, 6], [1, 6]], [[2, 0], [2, 6]]],
  '=': [[[0, 2], [4, 2]], [[0, 4], [4, 4]]],
  '\u2022': [[[2, 3], [2, 3]]],
};

const CHAR_W = 5;
const CHAR_H = 7;

function textWidth(s: string, scale: number): number {
  let w = 0;
  for (const ch of s.toUpperCase()) {
    if (ch === ' ') w += 3 * scale;
    else w += (CHAR_W + 1) * scale;
  }
  return w - scale;
}

function drawText(s: string, x: number, y: number, scale: number, c: number[]): void {
  let cx = x;
  const lw = Math.max(1, Math.round(scale * 0.22));
  for (const raw of s.toUpperCase()) {
    if (raw === ' ') {
      cx += 3 * scale;
      continue;
    }
    const glyph = FONT[raw];
    if (!glyph) {
      cx += (CHAR_W + 1) * scale;
      continue;
    }
    for (const stroke of glyph) {
      for (let i = 0; i + 1 < stroke.length; i++) {
        const [x0, y0] = stroke[i]!;
        const [x1, y1] = stroke[i + 1]!;
        line(cx + x0 * scale, y + y0 * scale, cx + x1 * scale, y + y1 * scale, lw, c);
      }
      if (stroke.length === 1) {
        const [gx, gy] = stroke[0]!;
        stamp(cx + gx * scale, y + gy * scale, lw, c);
      }
    }
    cx += (CHAR_W + 1) * scale;
  }
}

function drawTextCentred(s: string, cx: number, y: number, scale: number, c: number[]): void {
  drawText(s, cx - textWidth(s, scale) / 2, y, scale, c);
}

function wrap(s: string, scale: number, maxW: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const trial = cur ? `${cur} ${word}` : word;
    if (textWidth(trial, scale) <= maxW) cur = trial;
    else {
      if (cur) lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function paragraph(s: string, x: number, y: number, scale: number, maxW: number, c: number[], gap: number): number {
  let yy = y;
  for (const ln of wrap(s, scale, maxW)) {
    drawText(ln, x, yy, scale, c);
    yy += CHAR_H * scale + gap;
  }
  return yy;
}

// ---------------------------------------------------------------- pictures

function drawTrain(x: number, y: number, w: number, h: number): void {
  // The armoured train: dark green body, lit windows, wheels and rails.
  const body: [number, number][] = [
    [x, y + h * 0.25],
    [x + w, y + h * 0.25],
    [x + w, y + h * 0.72],
    [x, y + h * 0.72],
  ];
  fillPoly(body, [38, 78, 52]);
  rect(x, y + h * 0.25, w, 6, [20, 44, 30]);
  const winW = w / 9;
  for (let i = 0; i < 6; i++) {
    rect(x + w * 0.06 + i * (winW + w * 0.045), y + h * 0.36, winW, h * 0.2, [247, 220, 130]);
  }
  line(x, y + h * 0.82, x + w, y + h * 0.82, 5, INK);
  line(x, y + h * 0.92, x + w, y + h * 0.92, 5, INK);
  for (let i = 0; i < 7; i++) {
    line(x + (i * w) / 6, y + h * 0.8, x + (i * w) / 6, y + h * 0.95, 3, INK);
  }
  for (let i = 0; i < 4; i++) {
    stamp(x + w * (0.14 + i * 0.24), y + h * 0.74, 7, INK);
    stamp(x + w * (0.14 + i * 0.24), y + h * 0.74, 3, GREY);
  }
}

function drawFlags(x: number, y: number, w: number): void {
  // Two small flags on poles: China red, North Korea blue-white-red.
  line(x + 8, y, x + 8, y + 78, 3, INK);
  fillPoly([[x + 8, y + 4], [x + 8 + w, y + 4], [x + 8 + w, y + 34], [x + 8, y + 34]], RED);
  stamp(x + 8 + w * 0.3, y + 19, 5, GOLD);
  const x2 = x + w + 26;
  line(x2 + 8, y, x2 + 8, y + 78, 3, INK);
  fillPoly([[x2 + 8, y + 4], [x2 + 8 + w, y + 4], [x2 + 8 + w, y + 34], [x2 + 8, y + 34]], [240, 240, 240]);
  rect(x2 + 8, y + 4, w, 7, BLUE);
  rect(x2 + 8, y + 27, w, 7, RED);
  stamp(x2 + 8 + w / 2, y + 19, 6, RED);
}

function drawCapitol(x: number, y: number, w: number, h: number): void {
  // US Capitol dome, simplified.
  rect(x + w * 0.42, y + h * 0.1, w * 0.16, h * 0.2, INK);
  fillPoly(
    [
      [x + w * 0.3, y + h * 0.55],
      [x + w * 0.3, y + h * 0.38],
      [x + w * 0.42, y + h * 0.28],
      [x + w * 0.58, y + h * 0.28],
      [x + w * 0.7, y + h * 0.38],
      [x + w * 0.7, y + h * 0.55],
    ],
    INK,
  );
  rect(x + w * 0.14, y + h * 0.55, w * 0.72, h * 0.1, INK);
  rect(x + w * 0.08, y + h * 0.65, w * 0.84, h * 0.12, INK);
  rect(x + w * 0.04, y + h * 0.77, w * 0.92, h * 0.1, INK);
  for (let i = 0; i < 5; i++) rect(x + w * (0.18 + i * 0.14), y + h * 0.68, w * 0.05, h * 0.06, PAPER);
}

function drawSkyline(x: number, y: number, w: number, h: number): void {
  // Kyiv skyline under a burst.
  const tops = [0.5, 0.3, 0.55, 0.25, 0.45, 0.35, 0.6];
  const bw = w / tops.length;
  for (let i = 0; i < tops.length; i++) {
    rect(x + i * bw + 2, y + h * tops[i]!, bw - 4, h * (1 - tops[i]!), INK);
  }
  const cx = x + w * 0.72;
  const cy = y + h * 0.22;
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    line(cx, cy, cx + Math.cos(ang) * 26, cy + Math.sin(ang) * 26, 4, RED);
  }
  stamp(cx, cy, 10, GOLD);
}

function drawBoat(x: number, y: number, w: number, h: number): void {
  // Small boat on heavy waves.
  fillPoly(
    [
      [x + w * 0.1, y + h * 0.42],
      [x + w * 0.9, y + h * 0.42],
      [x + w * 0.78, y + h * 0.68],
      [x + w * 0.22, y + h * 0.68],
    ],
    [94, 52, 32],
  );
  line(x + w * 0.5, y + h * 0.42, x + w * 0.5, y + h * 0.08, 4, INK);
  fillPoly(
    [
      [x + w * 0.5, y + h * 0.1],
      [x + w * 0.82, y + h * 0.38],
      [x + w * 0.5, y + h * 0.38],
    ],
    RED,
  );
  for (let r = 0; r < 3; r++) {
    const yy = y + h * (0.76 + r * 0.09);
    const seg = (w - 20) / 4;
    for (let i = 0; i < 4; i++) {
      const xx = x + i * seg + (r % 2) * 8;
      line(xx, yy, Math.min(xx + 20, x + w - 2), yy, 4, SEA);
    }
  }
}

function drawCoin(x: number, y: number, r: number): void {
  // A coin marked 96: Buffett's age.
  stamp(x, y, r, GOLD);
  stamp(x, y, r - 6, [247, 243, 232]);
  stamp(x, y, r - 10, GOLD);
  drawText('96', x - textWidth('96', 3) / 2, y - 10, 3, INK);
}

// ---------------------------------------------------------------- layout

const M = 36; // page margin

// Masthead
rect(0, 0, W, 8, RED);
drawTextCentred('THE WORLD IN ONE DAY', W / 2, 34, 7, INK);
rect(M, 118, W - 2 * M, 3, INK);
drawTextCentred('THURSDAY 3 DECEMBER 2026', W / 2, 132, 3, RED);
rect(M, 168, W - 2 * M, 3, INK);
drawTextCentred('ONE DAY  •  ONE PAGE  •  THE WORLD\'S NEWS', W / 2, 180, 2, GREY);

// Lead story: Kim in Beijing
const leadY = 216;
frame(M, leadY, W - 2 * M, 236, INK, 3);
drawText('KIM IN BEIJING', M + 22, leadY + 18, 6, INK);
drawText('FIRST STATE VISIT BY A NORTH KOREAN LEADER SINCE 1982', M + 22, leadY + 66, 2, RED);
paragraph(
  'XI JINPING WELCOMES KIM JONG UN WITH A 21-GUN SALUTE AND TALKS ON DEEPER ECONOMIC TIES. THE ARMOURED TRAIN ROLLS ON TO TIANJIN.',
  M + 22,
  leadY + 100,
  2,
  520,
  INK,
  6,
);
drawTrain(M + 560, leadY + 96, 340, 110);
drawFlags(M + 600, leadY + 14, 52);

// Middle row: three stories
const midY = 472;
const midW = (W - 2 * M - 32) / 3;
const midH = 250;

function storyBox(x: number, kicker: string, head: string, body: string, art: (ax: number, ay: number, aw: number, ah: number) => void): void {
  frame(x, midY, midW, midH, INK, 2);
  drawText(kicker, x + 14, midY + 12, 2, RED);
  const headLines = wrap(head, 3, midW - 28);
  let yy = midY + 38;
  for (const ln of headLines) {
    drawText(ln, x + 14, yy, 3, INK);
    yy += 26;
  }
  art(x + 14, yy + 4, midW - 28, 42);
  paragraph(body, x + 14, yy + 54, 2, midW - 28, INK, 5);
}

storyBox(M, 'UNITED STATES', 'EPSTEIN BILL TO TRUMP', 'SENATE PASSES THE FILES BILL UNANIMOUSLY. VICTIMS AND STATES COULD SUE FOR THE RECORDS.', (ax, ay, aw, ah) =>
  drawCapitol(ax, ay, aw, ah),
);
storyBox(M + midW + 16, 'UKRAINE', 'KYIV HIT, TRUCE OFFERED', 'RUSSIAN STRIKES KILL 24 AND DAMAGE THE GERMAN EMBASSY. ZELENSKY OFFERS A CEASEFIRE.', (ax, ay, aw, ah) =>
  drawSkyline(ax, ay, aw, ah),
);
storyBox(M + 2 * (midW + 16), 'WEST AFRICA', 'BOAT TRAGEDY OFF MAURITANIA', 'MORE THAN 100 FEARED DEAD AS A MIGRANT BOAT FROM SENEGAL CAPSIZES ON THE ATLANTIC ROUTE.', (ax, ay, aw, ah) =>
  drawBoat(ax, ay, aw, ah),
);

// Bottom row: Buffett + chess/world briefs
const botY = 736;
frame(M, botY, 460, 150, INK, 2);
drawText('BUSINESS', M + 16, botY + 12, 2, RED);
drawText('BUFFETT DIES AT 96', M + 16, botY + 34, 3, INK);
paragraph('THE ORACLE OF OMAHA. BERKSHIRE SAYS ITS CHAIRMAN EMERITUS DIED PEACEFULLY.', M + 16, botY + 66, 2, 310, INK, 5);
drawCoin(M + 396, botY + 96, 40);

frame(M + 476, botY, W - 2 * M - 476, 150, INK, 2);
drawText('ALSO TODAY', M + 492, botY + 12, 2, RED);
paragraph(
  'US SUPREME COURT WEIGHS ASSAULT-RIFLE BANS. TRUMP SEEKS A $1.5 TRILLION DEFENCE BUDGET. LOS ANGELES BRACES FOR A WINTER STORM. NOBEL PEACE PRIZE BODY CHIEF DENIED A NEW TERM. GUKESH DRAWS GAME 7 OF THE WORLD CHESS FINAL.',
  M + 492,
  botY + 36,
  2,
  W - 2 * M - 508,
  INK,
  5,
);

// Footer
rect(M, 916, W - 2 * M, 3, INK);
drawTextCentred('DRAWN FROM THE REPORTS OF 3 DECEMBER 2026  •  THE WORLD IN ONE DAY', W / 2, 934, 2, GREY);

// ---------------------------------------------------------------- PNG writer

const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function writePng(): Buffer {
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 3 + 1)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (W * 3 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = writePng();
writeFileSync(join(outDir, 'entry.png'), png);
console.error(`wrote entry.png: ${png.length} bytes, ${W}x${H}`);
if (png.length > 1048576) console.error('picture cap: entry.png exceeds 1 MiB');
