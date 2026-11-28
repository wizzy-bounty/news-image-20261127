// The World in One Page: Friday 27 November 2026.
// A deterministic broadsheet drawn with the Node standard library alone.
// It writes one 1024x1024 PNG to /output/entry.png (MAKEFUN_OUTPUT_DIR
// stands in for /output outside the grader): mkdir -p out &&
// MAKEFUN_OUTPUT_DIR=out node main.ts

import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

type RGB = [number, number, number];

const PAPER: RGB = [247, 243, 232];
const INK: RGB = [24, 24, 28];
const RED: RGB = [192, 32, 40];
const NAVY: RGB = [24, 52, 96];
const GOLD: RGB = [212, 160, 32];
const TEAL: RGB = [16, 120, 120];
const SKY: RGB = [220, 238, 246];
const LAND: RGB = [232, 217, 168];
const GREEN: RGB = [36, 128, 64];
const ORANGE: RGB = [224, 112, 24];
const PURPLE: RGB = [104, 64, 160];
const GREY: RGB = [110, 110, 116];
const WHITE: RGB = [255, 255, 255];

class Canvas {
  px: Uint8Array;
  constructor() {
    this.px = new Uint8Array(W * H * 3);
    this.rect(0, 0, W, H, PAPER);
  }
  set(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    this.px[i] = c[0];
    this.px[i + 1] = c[1];
    this.px[i + 2] = c[2];
  }
  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
  }
  frame(x: number, y: number, w: number, h: number, c: RGB, t = 2): void {
    this.rect(x, y, w, t, c);
    this.rect(x, y + h - t, w, t, c);
    this.rect(x, y, t, h, c);
    this.rect(x + w - t, y, t, h, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 1): void {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.disc(x, y, Math.floor(t / 2), c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x += sx; }
      if (e2 <= dx) { err += dx; y += sy; }
    }
  }
  disc(cx: number, cy: number, r: number, c: RGB): void {
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++)
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) this.set(x, y, c);
  }
  ring(cx: number, cy: number, r: number, c: RGB, t = 2): void {
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++) {
        const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
        if (d <= r && d > r - t) this.set(x, y, c);
      }
  }
  poly(points: Array<[number, number]>, c: RGB): void {
    let minY = H;
    let maxY = 0;
    for (const p of points) {
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    for (let y = Math.max(0, minY); y <= Math.min(H - 1, maxY); y++) {
      const xs: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i]!;
        const b = points[(i + 1) % points.length]!;
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
          xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.ceil(xs[k]!); x <= Math.floor(xs[k + 1]!); x++) this.set(x, y, c);
      }
    }
  }
  polyLine(points: Array<[number, number]>, c: RGB, t = 2): void {
    for (let i = 0; i < points.length; i++) {
      const a = points[i]!;
      const b = points[(i + 1) % points.length]!;
      this.line(a[0], a[1], b[0], b[1], c, t);
    }
  }
}

// A compact 5x7 uppercase bitmap font, drawn from scratch for this page.
// Each glyph is seven rows of five bits, the high bit on the left.
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14], D: [28, 18, 17, 17, 17, 18, 28],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10], X: [17, 10, 4, 4, 4, 10, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31], '3': [14, 17, 1, 6, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 0, 12, 12],
  ',': [0, 0, 0, 0, 12, 4, 8], ':': [0, 12, 12, 0, 12, 12, 0],
  "'": [4, 4, 8, 0, 0, 0, 0], '"': [10, 10, 10, 0, 0, 0, 0],
  '!': [4, 4, 4, 4, 4, 0, 4], '?': [14, 17, 1, 6, 4, 0, 4],
  '-': [0, 0, 0, 31, 0, 0, 0], '+': [0, 4, 4, 31, 4, 4, 0],
  '/': [1, 1, 2, 4, 8, 16, 16], '(': [2, 4, 8, 8, 8, 4, 2],
  ')': [8, 4, 2, 2, 2, 4, 8], '%': [24, 25, 2, 4, 8, 19, 3],
  $: [4, 15, 20, 14, 5, 30, 4], '€': [7, 8, 31, 8, 31, 8, 7],
  '&': [12, 18, 20, 8, 21, 18, 13], ';': [0, 12, 12, 0, 12, 4, 8],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(cv: Canvas, x: number, y: number, s: string, c: RGB, scale = 1): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const glyph = FONT[ch] ?? FONT['?']!;
    for (let row = 0; row < 7; row++) {
      const bits = glyph[row]!;
      for (let col = 0; col < 5; col++) {
        if (bits & (16 >> col)) cv.rect(cx + col * scale, y + row * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}

function drawTextCentered(cv: Canvas, cx: number, y: number, s: string, c: RGB, scale = 1): void {
  drawText(cv, cx - Math.floor(textWidth(s, scale) / 2), y, s, c, scale);
}

function wrapText(s: string, maxChars: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (cur === '') cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// ---- world map -------------------------------------------------------
// Rough continent outlines as [longitude, latitude] rings, drawn on an
// equirectangular strip. Deliberately schematic: the numbered pins carry
// the geography, the shapes only have to read as the continents.
const CONTINENTS: Array<Array<[number, number]>> = [
  // North America
  [[-168, 66], [-140, 70], [-125, 71], [-110, 68], [-95, 69], [-85, 66], [-80, 62], [-78, 58], [-85, 55], [-92, 57], [-95, 50], [-89, 48], [-84, 46], [-76, 43], [-70, 42], [-74, 39], [-76, 35], [-80, 32], [-81, 26], [-84, 30], [-89, 30], [-94, 29], [-97, 26], [-97, 22], [-94, 18], [-90, 21], [-87, 21], [-88, 16], [-83, 9], [-79, 9], [-83, 15], [-90, 14], [-95, 16], [-102, 18], [-105, 20], [-110, 24], [-114, 29], [-117, 33], [-122, 37], [-124, 46], [-130, 54], [-140, 60], [-152, 58], [-162, 61]],
  // South America
  [[-77, 8], [-72, 12], [-64, 10], [-55, 6], [-50, 0], [-44, -3], [-35, -8], [-38, -15], [-39, -22], [-46, -25], [-50, -30], [-53, -34], [-57, -38], [-62, -41], [-65, -45], [-67, -50], [-68, -54], [-71, -55], [-73, -50], [-73, -44], [-72, -38], [-70, -30], [-70, -21], [-75, -15], [-79, -8], [-81, -4], [-80, 1]],
  // Africa
  [[-6, 35], [10, 37], [20, 32], [30, 31], [34, 28], [38, 22], [43, 12], [48, 11], [51, 12], [48, 5], [42, -2], [40, -10], [38, -18], [35, -24], [32, -29], [27, -33], [20, -35], [17, -32], [15, -27], [13, -18], [12, -10], [9, -1], [9, 4], [4, 6], [-2, 5], [-8, 5], [-13, 8], [-17, 15], [-16, 21], [-13, 27], [-9, 31]],
  // Europe
  [[-9, 43], [-2, 44], [-1, 46], [-5, 48], [0, 49], [2, 51], [5, 53], [8, 54], [8, 57], [12, 56], [18, 56], [21, 55], [24, 58], [28, 59], [30, 60], [28, 66], [32, 70], [40, 68], [45, 68], [40, 64], [38, 58], [35, 52], [32, 48], [30, 46], [28, 41], [23, 40], [22, 37], [19, 40], [16, 40], [16, 38], [12, 44], [10, 44], [7, 44], [3, 43], [0, 39], [-2, 37], [-6, 36], [-9, 37], [-9, 43]],
  // Asia
  [[40, 68], [55, 69], [70, 72], [85, 73], [100, 77], [115, 73], [130, 72], [150, 70], [170, 66], [178, 65], [170, 60], [160, 55], [156, 51], [142, 50], [141, 45], [135, 35], [129, 33], [122, 31], [120, 25], [114, 22], [108, 16], [109, 12], [104, 8], [100, 7], [98, 10], [94, 17], [92, 21], [89, 22], [86, 20], [80, 13], [77, 8], [72, 20], [66, 25], [61, 25], [57, 26], [52, 26], [50, 29], [48, 30], [43, 12], [45, 12], [52, 15], [55, 17], [59, 22], [55, 24], [50, 24], [48, 28], [44, 29], [42, 37], [36, 36], [30, 36], [27, 37], [30, 41], [32, 46], [35, 52], [38, 58]],
  // Australia
  [[113, -22], [114, -28], [115, -34], [118, -35], [124, -33], [130, -32], [136, -35], [140, -38], [145, -38], [150, -37], [153, -32], [153, -27], [151, -24], [149, -20], [146, -19], [142, -11], [142, -17], [141, -13], [136, -12], [135, -12], [132, -11], [126, -14], [122, -17], [117, -20]],
  // New Zealand (two small islands)
  [[173, -35], [176, -38], [174, -41], [172, -41]],
  [[168, -46], [171, -44], [173, -42], [170, -44]],
];

interface MapBox { x: number; y: number; w: number; h: number }

function project(box: MapBox, lon: number, lat: number): [number, number] {
  const x = box.x + Math.round(((lon + 180) / 360) * box.w);
  const y = box.y + Math.round(((85 - lat) / 145) * box.h);
  return [x, y];
}

function drawMap(cv: Canvas, box: MapBox): void {
  cv.rect(box.x, box.y, box.w, box.h, SKY);
  for (const ring of CONTINENTS) {
    const pts = ring.map((p) => project(box, p[0], p[1]));
    cv.poly(pts, LAND);
    cv.polyLine(pts, INK, 2);
  }
  // Antarctica strip along the bottom of the map.
  const ay = box.y + box.h - 10;
  cv.rect(box.x, ay, box.w, 10, WHITE);
  cv.line(box.x, ay, box.x + box.w, ay, INK, 2);
}

function drawPin(cv: Canvas, box: MapBox, lon: number, lat: number, n: number): void {
  const [px, py] = project(box, lon, lat);
  const x = Math.max(box.x + 11, Math.min(box.x + box.w - 11, px));
  const y = Math.max(box.y + 11, Math.min(box.y + box.h - 11, py));
  cv.disc(x, y, 10, RED);
  cv.ring(x, y, 10, INK, 2);
  drawTextCentered(cv, x, y - 3, String(n), WHITE, 1);
}

// ---- story scenes ----------------------------------------------------
// Small bold pictograms, one per story, drawn inside a card's scene box.
type Scene = (cv: Canvas, x: number, y: number, w: number, h: number) => void;

const sceneSpeech: Scene = (cv, x, y, w, h) => {
  cv.rect(x + 8, y + 8, w - 16, h - 24, WHITE);
  cv.frame(x + 8, y + 8, w - 16, h - 24, NAVY, 3);
  cv.poly([[x + 26, y + h - 16], [x + 40, y + h - 16], [x + 28, y + h - 2]], WHITE);
  drawTextCentered(cv, x + w / 2, y + 20, '"CAN\'T BE', NAVY, 2);
  drawTextCentered(cv, x + w / 2, y + 36, 'A FRIEND"', NAVY, 2);
};

const sceneDrone: Scene = (cv, x, y, w, h) => {
  const cx = x + w / 2;
  const cy = y + h / 2 - 4;
  cv.line(cx - 34, cy - 14, cx + 34, cy + 14, INK, 3);
  cv.line(cx - 34, cy + 14, cx + 34, cy - 14, INK, 3);
  for (const [dx, dy] of [[-34, -14], [34, -14], [-34, 14], [34, 14]] as Array<[number, number]>) {
    cv.ring(cx + dx, cy + dy, 9, RED, 3);
  }
  cv.rect(cx - 10, cy - 7, 20, 14, INK);
  cv.disc(cx, cy, 3, RED);
  cv.line(cx - 16, y + h - 6, cx, cy + 8, INK, 3);
  cv.line(cx + 16, y + h - 6, cx, cy + 8, INK, 3);
};

const sceneEu: Scene = (cv, x, y, w, h) => {
  const cx = x + w / 2;
  const cy = y + h / 2;
  cv.disc(cx, cy, 26, NAVY);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    cv.disc(cx + Math.round(Math.cos(a) * 18), cy + Math.round(Math.sin(a) * 18), 3, GOLD);
  }
  drawTextCentered(cv, cx, cy - 7, 'EU', WHITE, 2);
};

const sceneJet: Scene = (cv, x, y, w, h) => {
  const cx = x + w / 2;
  const cy = y + h / 2;
  cv.poly([[cx + 40, cy], [cx - 6, cy - 6], [cx - 34, cy - 22], [cx - 26, cy - 2], [cx - 40, cy - 4], [cx - 36, cy + 4], [cx - 26, cy + 4], [cx - 34, cy + 22], [cx - 6, cy + 6]], GREY);
  cv.polyLine([[cx + 40, cy], [cx - 6, cy - 6], [cx - 34, cy - 22], [cx - 26, cy - 2], [cx - 40, cy - 4], [cx - 36, cy + 4], [cx - 26, cy + 4], [cx - 34, cy + 22], [cx - 6, cy + 6]], INK, 2);
  cv.line(x + 6, cy + 18, cx - 44, cy + 8, SKY, 3);
};

const sceneSeats: Scene = (cv, x, y, w, h) => {
  const base = y + h - 10;
  cv.rect(x + 12, base - 34, 46, 34, NAVY);
  cv.rect(x + 62, base - 30, 40, 30, RED);
  cv.rect(x + 106, base - 8, 16, 8, GOLD);
  cv.line(x + 8, base - 36, x + w - 8, base - 36, INK, 2);
  drawText(cv, x + 16, base - 26, '65', WHITE, 2);
  drawText(cv, x + 66, base - 22, '58', WHITE, 2);
  drawText(cv, x + 106, base - 22, '7', INK, 2);
};

const sceneScales: Scene = (cv, x, y, w, h) => {
  const cx = x + w / 2;
  cv.line(cx, y + 8, cx, y + h - 12, INK, 3);
  cv.line(cx - 36, y + 14, cx + 36, y + 14, INK, 3);
  cv.line(cx - 36, y + 14, cx - 46, y + 30, INK, 2);
  cv.line(cx - 36, y + 14, cx - 26, y + 30, INK, 2);
  cv.line(cx + 36, y + 14, cx + 26, y + 30, INK, 2);
  cv.line(cx + 36, y + 14, cx + 46, y + 30, INK, 2);
  cv.poly([[cx - 50, y + 30], [cx - 22, y + 30], [cx - 36, y + 40]], GOLD);
  cv.poly([[cx + 22, y + 30], [cx + 50, y + 30], [cx + 36, y + 40]], GOLD);
  cv.rect(cx - 18, y + h - 12, 36, 6, INK);
  cv.disc(cx, y + 10, 4, GOLD);
};

const sceneStorm: Scene = (cv, x, y, w, h) => {
  const cx = x + w / 2;
  cv.disc(cx - 22, y + 22, 16, GREY);
  cv.disc(cx + 4, y + 16, 20, GREY);
  cv.disc(cx + 28, y + 24, 14, GREY);
  cv.rect(cx - 36, y + 22, 74, 12, GREY);
  cv.poly([[cx + 2, y + 34], [cx - 10, y + 52], [cx - 1, y + 52], [cx - 8, y + h - 4], [cx + 10, y + 48], [cx + 1, y + 48]], GOLD);
  cv.line(cx - 30, y + 40, cx - 36, y + 54, NAVY, 3);
  cv.line(cx + 26, y + 40, cx + 20, y + 54, NAVY, 3);
};

const sceneChart: Scene = (cv, x, y, w, h) => {
  const base = y + h - 10;
  cv.line(x + 10, base, x + w - 8, base, INK, 2);
  cv.rect(x + 20, base - 44, 24, 44, RED);
  cv.rect(x + 56, base - 26, 24, 26, TEAL);
  drawText(cv, x + 16, base - 56, '365', RED, 1);
  drawText(cv, x + 52, base - 38, '216', TEAL, 1);
  cv.line(x + 92, base - 12, x + w - 14, base - 46, RED, 3);
  cv.poly([[x + w - 14, base - 46], [x + w - 24, base - 44], [x + w - 16, base - 36]], RED);
};

const sceneVirus: Scene = (cv, x, y, w, h) => {
  const cx = x + w / 2;
  const cy = y + h / 2;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const x1 = cx + Math.round(Math.cos(a) * 16);
    const y1 = cy + Math.round(Math.sin(a) * 16);
    const x2 = cx + Math.round(Math.cos(a) * 26);
    const y2 = cy + Math.round(Math.sin(a) * 26);
    cv.line(x1, y1, x2, y2, RED, 3);
    cv.disc(x2, y2, 4, RED);
  }
  cv.disc(cx, cy, 17, RED);
  cv.disc(cx - 6, cy - 5, 3, WHITE);
  cv.disc(cx + 6, cy + 4, 3, WHITE);
  cv.disc(cx + 2, cy - 9, 2, WHITE);
};

const sceneGavel: Scene = (cv, x, y, w, h) => {
  cv.line(x + 34, y + h - 14, x + w - 34, y + 22, INK, 5);
  cv.rect(x + w - 62, y + 6, 40, 16, GOLD);
  cv.frame(x + w - 62, y + 6, 40, 16, INK, 2);
  cv.rect(x + w - 56, y + 2, 28, 4, INK);
  cv.rect(x + w - 56, y + 22, 28, 4, INK);
  cv.rect(x + 20, y + h - 8, 64, 6, INK);
  cv.rect(x + 30, y + h - 14, 44, 6, GOLD);
};

const scenePenguin: Scene = (cv, x, y, w, h) => {
  const cx = x + w / 2 - 18;
  cv.disc(cx, y + 20, 13, INK);
  cv.rect(cx - 13, y + 18, 26, 28, INK);
  cv.disc(cx, y + 32, 9, WHITE);
  cv.rect(cx - 9, y + 30, 18, 14, WHITE);
  cv.disc(cx - 5, y + 17, 2, WHITE);
  cv.disc(cx + 5, y + 17, 2, WHITE);
  cv.poly([[cx - 4, y + 22], [cx + 4, y + 22], [cx, y + 27]], ORANGE);
  cv.line(cx - 13, y + 28, cx - 20, y + 40, INK, 3);
  cv.line(cx + 13, y + 28, cx + 20, y + 40, INK, 3);
  cv.rect(x + 8, y + h - 6, w - 16, 4, WHITE);
  cv.line(cx + 34, y + 16, cx + 48, y + 30, NAVY, 2);
  cv.line(cx + 48, y + 30, cx + 40, y + 42, NAVY, 2);
};

const sceneHouse: Scene = (cv, x, y, w, h) => {
  const cx = x + w / 2;
  cv.poly([[cx - 34, y + 26], [cx, y + 6], [cx + 34, y + 26]], RED);
  cv.rect(cx - 26, y + 26, 52, 30, WHITE);
  cv.frame(cx - 26, y + 26, 52, 30, INK, 2);
  cv.rect(cx - 7, y + 38, 14, 18, NAVY);
  cv.disc(cx + 24, y + 14, 8, GOLD);
  cv.line(cx + 24, y + 14, cx + 24, y + 26, GOLD, 3);
};

const sceneBank: Scene = (cv, x, y, w, h) => {
  const cx = x + w / 2;
  cv.poly([[cx - 40, y + 16], [cx, y + 4], [cx + 40, y + 16]], NAVY);
  for (let i = 0; i < 4; i++) cv.rect(cx - 34 + i * 18, y + 20, 8, 26, GOLD);
  cv.rect(cx - 40, y + 48, 80, 6, NAVY);
  cv.disc(cx, y + 11, 4, GOLD);
};

const sceneCourt: Scene = (cv, x, y, w, h) => {
  const cx = x + w / 2;
  cv.poly([[cx - 42, y + 16], [cx, y + 2], [cx + 42, y + 16]], NAVY);
  cv.rect(cx - 42, y + 16, 84, 5, NAVY);
  for (let i = 0; i < 5; i++) cv.rect(cx - 36 + i * 16, y + 23, 8, 24, INK);
  cv.rect(cx - 42, y + 48, 84, 6, NAVY);
  cv.disc(cx, y + 10, 4, GOLD);
};

const sceneGlobe: Scene = (cv, x, y, w, h) => {
  const cx = x + w / 2;
  const cy = y + h / 2;
  cv.disc(cx, cy, 24, SKY);
  cv.ring(cx, cy, 24, NAVY, 3);
  cv.line(cx - 24, cy, cx + 24, cy, NAVY, 2);
  cv.line(cx, cy - 24, cx, cy + 24, NAVY, 2);
  cv.poly([[cx - 14, cy - 12], [cx - 2, cy - 16], [cx + 2, cy - 6], [cx - 8, cy - 2]], GREEN);
  cv.poly([[cx + 6, cy + 4], [cx + 16, cy + 2], [cx + 14, cy + 12], [cx + 8, cy + 12]], GREEN);
};

// ---- the day's stories ----------------------------------------------
// Every story happened, or was first reported, on Friday 27 November
// 2026. Numbers are the figures the named source published that day.
interface Story {
  n: number;
  region: string;
  cat: string;
  headline: string;
  sub: string;
  why: string;
  stat: string;
  source: string;
  scene: Scene;
  tint: RGB;
  lon: number;
  lat: number;
}

const STORIES: Story[] = [
  { n: 1, region: 'EUROPE', cat: 'DIPLOMACY', headline: "ZELENSKY: PUTIN CAN'T BE A FRIEND", sub: "TRUMP'S 'MY FRIEND' IS 'STRANGE', HE TELLS BBC. AIR DEFENCE IN DEFICIT", why: 'WHY: ALLIES SPLIT ON MOSCOW', stat: '2022', source: 'BBC', scene: sceneSpeech, tint: SKY, lon: 30, lat: 50 },
  { n: 2, region: 'MIDDLE EAST', cat: 'CONFLICT', headline: 'DRONE ROW OVER 2 DEAD ITALIANS', sub: 'ROME: IRANIAN-MADE DRONE HIT KUWAIT SITE. TEHRAN DENIES, OFFERS PROBE', why: 'WHY: GULF STRIKE RAISES ESCALATION', stat: '2', source: 'REUTERS', scene: sceneDrone, tint: [252, 232, 220], lon: 47, lat: 29 },
  { n: 3, region: 'EUROPE', cat: 'SUMMIT', headline: 'EU SUMMIT ENDS WITH NO DEAL', sub: '24 STATES BACK €45BN UKRAINE LOAN. BUDGET TALKS RETURN 17-18 DEC', why: 'WHY: UKRAINE FUNDING STILL UNSETTLED', stat: '€45BN', source: 'REUTERS', scene: sceneEu, tint: SKY, lon: 4, lat: 50 },
  { n: 4, region: 'ASIA', cat: 'ELECTION', headline: '30 WARPLANES CIRCLE TAIWAN', sub: '26 CROSSED MEDIAN LINE ON EVE OF LOCAL VOTE IN 22 CITIES, COUNTIES', why: 'WHY: PRESSURE BEFORE TAIWAN VOTE', stat: '30', source: 'REUTERS', scene: sceneJet, tint: [252, 232, 220], lon: 121, lat: 25 },
  { n: 5, region: 'OCEANIA', cat: 'ELECTION', headline: 'NZ COALITION ONE SEAT SHORT', sub: 'FINAL COUNT: 65 OF 130. NEW OPPORTUNITY PARTY, 7 SEATS, HOLDS BALANCE', why: 'WHY: SMALL PARTY HOLDS POWER', stat: '65/130', source: 'REUTERS', scene: sceneSeats, tint: [232, 244, 224], lon: 174, lat: -41 },
  { n: 6, region: 'N AMERICA', cat: 'COURTS', headline: 'QUEBEC SYMBOLS BAN UPHELD', sub: 'SUPREME COURT BACKS BILL 21 IN 520-PAGE RULING. RIGHTS GROUPS PROTEST', why: 'WHY: SECULARISM FIGHT GOES ON', stat: '6-1', source: 'AP', scene: sceneScales, tint: [240, 236, 248], lon: -72, lat: 47 },
  { n: 7, region: 'N AMERICA', cat: 'WEATHER', headline: 'STORM CUTS POWER ACROSS US EAST', sub: "961,000 LOST POWER AT PEAK. MACY'S PARADE POSTPONED FIRST TIME IN 100 YRS", why: 'WHY: GRID FAILS IN HOLIDAY WEEK', stat: '961K', source: 'REUTERS', scene: sceneStorm, tint: SKY, lon: -76, lat: 37 },
  { n: 8, region: 'N AMERICA', cat: 'ECONOMY', headline: 'US TRADE GAP WIDENS TO $149.5BN', sub: 'OCTOBER IMPORTS HIT RECORD $365.3BN AS AI CAPITAL GOODS SURGE', why: 'WHY: AI IMPORTS DRIVE DEFICIT', stat: '$149.5BN', source: 'CENSUS', scene: sceneChart, tint: [232, 244, 224], lon: -98, lat: 40 },
  { n: 9, region: 'AFRICA', cat: 'HEALTH', headline: 'CONGO EBOLA PASSES 12,000 CASES', sub: '12,021 CASES, 5,904 DEAD. FIGHTING IN ITURI DISRUPTS THE RESPONSE', why: 'WHY: WAR SLOWS EBOLA FIGHT', stat: '12,021', source: 'WHO', scene: sceneVirus, tint: [252, 232, 220], lon: 23, lat: -3 },
  { n: 10, region: 'AFRICA', cat: 'COURTS', headline: 'KENYA CULT LEADER CONVICTED', sub: 'MACKENZIE GUILTY ON 123 MANSLAUGHTER COUNTS. ALREADY SERVING 200 YEARS', why: 'WHY: JUSTICE FOR CULT VICTIMS', stat: '123', source: 'AL JAZEERA', scene: sceneGavel, tint: [240, 236, 248], lon: 37, lat: 0 },
  { n: 11, region: 'ANTARCTICA', cat: 'CLIMATE', headline: 'SEA ICE AT RECORD LOW', sub: 'MID-OCTOBER EXTENT 12% BELOW AVERAGE, LOWEST SINCE RECORDS BEGAN 1979', why: 'WHY: POLAR ICE AT RECORD LOW', stat: '-12%', source: 'AAD', scene: scenePenguin, tint: SKY, lon: 20, lat: -57 },
  { n: 12, region: 'EUROPE', cat: 'ELECTION', headline: "HOUSING DECIDES SPAIN'S VOTE", sub: 'SNAP ELECTION SUNDAY. FEIJOO PROMISES 1 MILLION HOMES, PP AHEAD IN POLLS', why: 'WHY: HOMES SWING SPAIN VOTE', stat: '1M', source: 'BBC', scene: sceneHouse, tint: [232, 244, 224], lon: -4, lat: 40 },
  { n: 13, region: 'S. AMERICA', cat: 'ECONOMY', headline: "BANKER TO RUN BRAZIL'S FINANCES", sub: 'LULA PICKS BRADESCO CHAIR TRABUCO. REAL JUMPS 2.4% AS MARKETS RALLY', why: 'WHY: MARKETS TRUST NEW TEAM', stat: '+2.4%', source: 'BLOOMBERG', scene: sceneBank, tint: [232, 244, 224], lon: -52, lat: -10 },
  { n: 14, region: 'ASIA', cat: 'JUSTICE', headline: 'MYANMAR DEFIES WORLD COURT', sub: 'ICJ FOUND GENOCIDE, 9-6: FIRST STATE HELD RESPONSIBLE. JUNTA REJECTS ORDERS', why: 'WHY: COURT RULING TESTED', stat: '9-6', source: 'REUTERS', scene: sceneCourt, tint: [240, 236, 248], lon: 96, lat: 21 },
  { n: 15, region: 'ASIA', cat: 'JUSTICE', headline: 'DUTERTE TRIAL OPENS MONDAY', sub: '3 COUNTS AT THE HAGUE: 84 MURDERS ALLEGED, 500+ VICTIMS REPRESENTED', why: 'WHY: DRUG WAR FACES JUDGES', stat: '3', source: 'ICC', scene: sceneCourt, tint: [252, 232, 220], lon: 122, lat: 13 },
  { n: 16, region: 'GLOBAL', cat: 'DIPLOMACY', headline: 'TRUMP: PUTIN WELCOME AT G20', sub: 'FLORIDA SUMMIT 14-15 DEC. TRUMP DOUBTS PUTIN WILL ATTEND', why: 'WHY: G20 DIPLOMACY IN DOUBT', stat: 'DEC 14', source: 'AJP', scene: sceneGlobe, tint: SKY, lon: -81, lat: 25 },
];

const BRIEFS: string[] = [
  'US JET DISABLES BLOCKADE-RUNNER - CENTCOM',
  'NORSE ATLANTIC GROUNDS ALL FLIGHTS - AJP',
  'CHINA: 5-YEAR DEFENCE-ED PLAN - AJP',
  'UN: HUNGER WORSENS IN 16 HOTSPOTS - FAO',
  'DARK EAGLE HYPERSONIC BATTERY READY - AJP',
  'SAUDI JAZAN REFINERY HIT, 1 DEAD - KT',
  'BLACK FRIDAY ONLINE SEEN AT $12.9BN - ADOBE',
  'GUKESH-SINDAROV GAME 3 DRAWN 1.5-1.5 - IANS',
  'BRAR DEBUTS AS INDIA BOWL IN NZ TEST - IANS',
  'SPAIN SENDS TROOPS TO EL HIERRO - AJP',
  'NVIDIA CHIP SHIPMENTS IN LIMBO - REUTERS',
  'DE COS TIPPED AS NEXT ECB CHIEF - AJP',
  'GAZA: 10 KILLED, HAMAS WEIGHS REPLY - AJP',
  'HELICOPTERS COLLIDE NEAR EVEREST - AJP',
  'IRAQ ORDERS KURDISH OIL TAKEOVER - AJP',
  'FRANCE MAINSTREAM IN TURMOIL - BBC',
  'FIFA DATA STOLEN IN CYBERATTACK - FIFA',
  'ANTONELLI TOPS QATAR GP PRACTICE - BBC',
  'INDIA WOMEN BEAT MALAYSIA 6-2 - IANS',
  'FRANCE AFP HIT BY CYBERATTACK - AFP',
];

function drawCard(cv: Canvas, s: Story, x: number, y: number, w: number, h: number): void {
  cv.rect(x, y, w, h, WHITE);
  cv.frame(x, y, w, h, INK, 2);
  // header: number badge, region, category badge, source
  cv.rect(x + 5, y + 4, 22, 16, RED);
  drawTextCentered(cv, x + 16, y + 8, String(s.n), WHITE, 1);
  drawText(cv, x + 31, y + 8, s.region, NAVY, 1);
  const catW = textWidth(s.cat, 1) + 8;
  const catX = x + 31 + textWidth(s.region, 1) + 8;
  cv.rect(catX, y + 4, catW, 16, s.tint);
  cv.frame(catX, y + 4, catW, 16, INK, 1);
  drawText(cv, catX + 4, y + 8, s.cat, INK, 1);
  drawText(cv, x + w - 5 - textWidth(s.source, 1), y + 8, s.source, GREY, 1);
  // scene strip with the story's key figure
  cv.rect(x + 5, y + 24, w - 10, 52, s.tint);
  cv.frame(x + 5, y + 24, w - 10, 52, INK, 1);
  s.scene(cv, x + 9, y + 26, 140, 48);
  drawText(cv, x + w - 9 - textWidth(s.stat, 2), y + 40, s.stat, RED, 2);
  // headline and summary
  const head = wrapText(s.headline, 19).slice(0, 2);
  head.forEach((ln, i) => drawText(cv, x + 7, y + 81 + i * 17, ln, INK, 2));
  const sub = wrapText(s.sub, 38).slice(0, 2);
  sub.forEach((ln, i) => drawText(cv, x + 7, y + 116 + i * 10, ln, GREY, 1));
  drawText(cv, x + 7, y + 134, s.why, RED, 1);
}

function drawPage(cv: Canvas): void {
  // masthead
  cv.rect(16, 10, W - 32, 3, INK);
  drawTextCentered(cv, 462, 20, 'FRIDAY 27 NOVEMBER 2026', RED, 5);
  drawTextCentered(cv, 462, 58, 'THE WORLD IN ONE PAGE', INK, 6);
  // date-check box, top right
  cv.rect(862, 14, 146, 62, WHITE);
  cv.frame(862, 14, 146, 62, RED, 2);
  drawTextCentered(cv, 935, 18, 'DATE CHECK', RED, 1);
  drawTextCentered(cv, 935, 28, 'FRI 27 NOV 2026', INK, 1);
  drawTextCentered(cv, 935, 38, 'LEFT OUT: THANKSGIVING', GREY, 1);
  drawTextCentered(cv, 935, 48, '26 NOV, SPAIN VOTE', GREY, 1);
  drawTextCentered(cv, 935, 58, '29 NOV, CYBER MON 30', GREY, 1);
  drawTextCentered(cv, W / 2, 104, '36 STORIES - 16 DRAWN - 9 REGIONS - 18 SOURCES', NAVY, 2);
  // timeline strip: the day's turning points
  cv.rect(16, 122, W - 32, 16, NAVY);
  drawTextCentered(cv, W / 2, 126, 'THE DAY IN UTC: NZ COUNT LANDS - STORES OPEN 06:00 ET - EU SUMMIT ENDS - GAME 3 DRAWN - STORM PEAK 961K OUT', WHITE, 1);
  // map with numbered pins
  const box: MapBox = { x: 16, y: 144, w: W - 32, h: 120 };
  drawMap(cv, box);
  cv.frame(box.x, box.y, box.w, box.h, INK, 2);
  for (const s of STORIES) drawPin(cv, box, s.lon, s.lat, s.n);
  drawText(cv, box.x + 8, box.y + 6, 'WHERE IT HAPPENED', NAVY, 1);
  // story grid
  const gx = 16;
  const gy = 272;
  const cw = 242;
  const ch = 146;
  const gap = 8;
  STORIES.forEach((s, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    drawCard(cv, s, gx + col * (cw + gap), gy + row * (ch + gap), cw, ch);
  });
  // briefs strip
  const by = gy + 4 * (ch + gap) + 2;
  drawText(cv, 16, by, 'ALSO ON FRIDAY - 20 MORE STORIES', RED, 2);
  BRIEFS.forEach((b, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const bx = 16 + col * 334;
    const yy = by + 19 + row * 12;
    cv.rect(bx, yy, 22, 11, NAVY);
    drawTextCentered(cv, bx + 11, yy + 2, String(17 + i), WHITE, 1);
    drawText(cv, bx + 26, yy + 2, b, INK, 1);
  });
  // footer
  const fy = by + 104;
  cv.rect(16, fy, W - 32, 2, INK);
  drawTextCentered(cv, W / 2, fy + 6, 'SOURCES: REUTERS - AP - BBC - BLOOMBERG - CENSUS - WHO - AAD - ICC - IANS - ADOBE - FAO - AFP - AJP', GREY, 1);
  drawTextCentered(cv, W / 2, fy + 16, 'EVERY STORY HAPPENED OR WAS FIRST REPORTED ON FRIDAY 27 NOVEMBER 2026', NAVY, 1);
}

// ---- PNG encoding ----------------------------------------------------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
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

function encodePng(cv: Canvas): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(cv.px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolour
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const canvas = new Canvas();
drawPage(canvas);
const png = encodePng(canvas);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
writeFileSync(join(outDir, 'entry.png'), png);
console.error(`entry.png: ${png.length} bytes, ${W}x${H} pixels`);
