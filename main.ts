// Deny Everything: The Golden Retriever Sofa
// Pure Node (>=22) standard library, zero dependencies. Everything is drawn
// by hand into a supersampled RGB buffer and encoded as a PNG from scratch.
// Output: $MAKEFUN_OUTPUT_DIR/entry.png (default /output/entry.png), 1024x1024.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = 1024; // final image edge
const SS = 2; // supersample factor for antialiasing
const W = OUT * SS;
const H = OUT * SS;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];

const INK: RGB = [43, 36, 32];
const WALL: RGB = [246, 231, 205];
const WALL_D: RGB = [236, 213, 175];
const FLOOR: RGB = [198, 142, 96];
const FLOOR_D: RGB = [170, 117, 75];
const RUG: RGB = [178, 76, 68];
const RUG_D: RGB = [150, 58, 52];
const SOFA: RGB = [47, 111, 104];
const SOFA_D: RGB = [34, 85, 79];
const SOFA_L: RGB = [76, 142, 132];
const CUSH: RGB = [226, 124, 64];
const CUSH_D: RGB = [194, 97, 44];
const FLUFF: RGB = [255, 253, 248];
const FLUFF_S: RGB = [231, 224, 211];
const GOLD: RGB = [233, 169, 77];
const GOLD_D: RGB = [197, 129, 49];
const GOLD_L: RGB = [248, 204, 129];
const CREAM: RGB = [252, 237, 206];
const PINK: RGB = [228, 132, 130];
const WHITE: RGB = [255, 255, 255];
const GREY: RGB = [124, 128, 136];

// Deterministic PRNG (mulberry32) so every run paints the identical cartoon.
let seed = 20261215;
function rnd(): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function blend(x: number, y: number, c: RGB, a: number): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = px[i] + (c[0] - px[i]) * a;
  px[i + 1] = px[i + 1] + (c[1] - px[i + 1]) * a;
  px[i + 2] = px[i + 2] + (c[2] - px[i + 2]) * a;
}

// Fill every supersampled pixel in a 1024-space box whose centre passes test().
function raster(
  x0: number, y0: number, x1: number, y1: number,
  test: (x: number, y: number) => boolean, c: RGB, a = 1,
): void {
  const ix0 = Math.max(0, Math.floor(x0 * SS));
  const iy0 = Math.max(0, Math.floor(y0 * SS));
  const ix1 = Math.min(W - 1, Math.ceil(x1 * SS));
  const iy1 = Math.min(H - 1, Math.ceil(y1 * SS));
  for (let y = iy0; y <= iy1; y++) {
    for (let x = ix0; x <= ix1; x++) {
      if (test((x + 0.5) / SS, (y + 0.5) / SS)) blend(x, y, c, a);
    }
  }
}

function rect(x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1): void {
  raster(x0, y0, x1, y1, (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1, c, a);
}

function ellipse(
  cx: number, cy: number, rx: number, ry: number, c: RGB,
  outline: RGB | null = INK, ow = 5, a = 1,
): void {
  const inside = (x: number, y: number, s: number): boolean => {
    const dx = (x - cx) / (rx * s);
    const dy = (y - cy) / (ry * s);
    return dx * dx + dy * dy <= 1;
  };
  raster(cx - rx - ow, cy - ry - ow, cx + rx + ow, cy + ry + ow,
    (x, y) => inside(x, y, 1), c, a);
  if (outline && ow > 0) {
    const half = ow / 2 / Math.max(rx, ry);
    const grow = 1 + half;
    raster(cx - rx * grow - 2, cy - ry * grow - 2, cx + rx * grow + 2, cy + ry * grow + 2,
      (x, y) => inside(x, y, grow) && !inside(x, y, 1 - half), outline, a);
  }
}

function rrect(
  x0: number, y0: number, x1: number, y1: number, r: number, c: RGB,
  outline: RGB | null = INK, ow = 5,
): void {
  const sdf = (x: number, y: number): number => {
    const qx = Math.abs(x - (x0 + x1) / 2) - ((x1 - x0) / 2 - r);
    const qy = Math.abs(y - (y0 + y1) / 2) - ((y1 - y0) / 2 - r);
    const ax = Math.max(qx, 0);
    const ay = Math.max(qy, 0);
    return Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - r;
  };
  raster(x0 - ow, y0 - ow, x1 + ow, y1 + ow, (x, y) => sdf(x, y) <= 0, c);
  if (outline && ow > 0) {
    raster(x0 - ow, y0 - ow, x1 + ow, y1 + ow,
      (x, y) => sdf(x, y) <= ow / 2 && sdf(x, y) >= -ow / 2, outline);
  }
}

type Pt = [number, number];

function poly(pts: Pt[], c: RGB, outline: RGB | null = INK, ow = 5, a = 1): void {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  raster(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  }, c, a);
  if (outline && ow > 0) stroke([...pts, pts[0]], outline, ow, a);
}

function stroke(pts: Pt[], c: RGB, w = 5, a = 1): void {
  for (let s = 0; s + 1 < pts.length; s++) {
    const [ax, ay] = pts[s];
    const [bx, by] = pts[s + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    raster(
      Math.min(ax, bx) - w, Math.min(ay, by) - w,
      Math.max(ax, bx) + w, Math.max(ay, by) + w,
      (x, y) => {
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
        return Math.hypot(x - (ax + t * dx), y - (ay + t * dy)) <= w / 2;
      }, c, a,
    );
  }
}

function arc(
  cx: number, cy: number, rx: number, ry: number,
  a0: number, a1: number, c: RGB, w = 5,
): void {
  const pts: Pt[] = [];
  const steps = Math.max(12, Math.floor(Math.abs(a1 - a0) / 6));
  for (let i = 0; i <= steps; i++) {
    const t = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
    pts.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]);
  }
  stroke(pts, c, w);
}

// One wad of cushion stuffing: overlapping lobes, ink outline, inner curls.
function puff(cx: number, cy: number, r: number, shaded = false): void {
  const base = shaded ? FLUFF_S : FLUFF;
  const lobes: [number, number, number][] = [
    [0, 0, 1], [-0.62, 0.16, 0.66], [0.62, 0.14, 0.7],
    [-0.3, -0.4, 0.64], [0.34, -0.38, 0.6], [0, 0.34, 0.68],
  ];
  for (const [dx, dy, s] of lobes) {
    ellipse(cx + dx * r, cy + dy * r, s * r, s * r * 0.82, base, INK, 3.5);
  }
  arc(cx - 0.24 * r, cy - 0.04 * r, 0.26 * r, 0.18 * r, 30, 290, [192, 184, 170], 3);
  arc(cx + 0.28 * r, cy + 0.14 * r, 0.24 * r, 0.16 * r, 30, 290, [192, 184, 170], 3);
}

// ---- scene, first half: room, sofa, the exploded cushion -------------------

function drawRoom(): void {
  rect(0, 0, OUT, 700, WALL);
  rect(0, 700, OUT, OUT, FLOOR);
  for (const x of [128, 384, 640, 896]) stroke([[x, 0], [x, 700]], WALL_D, 4);
  rect(0, 688, OUT, 712, WALL_D);
  stroke([[0, 712], [OUT, 712]], INK, 5);
  for (const y of [762, 830, 906, 978]) stroke([[0, y], [OUT, y]], FLOOR_D, 4);
  for (const [x, y] of [[180, 762], [520, 830], [840, 762], [300, 906], [700, 978]] as Pt[]) {
    stroke([[x, y], [x - 26, y + 62]], FLOOR_D, 4);
  }
  // picture frame knocked crooked by the blast
  poly([[96, 96], [286, 74], [302, 238], [112, 262]], [255, 250, 238], INK, 7);
  ellipse(173, 141, 23, 23, [250, 196, 84], INK, 4);
  poly([[128, 232], [196, 164], [238, 208], [268, 176], [288, 228]], [120, 168, 110], INK, 4);
  // rug
  ellipse(512, 906, 426, 100, RUG, INK, 6);
  ellipse(512, 908, 362, 70, RUG_D, null, 0);
  ellipse(512, 908, 296, 46, RUG, null, 0);
}

function drawSofa(): void {
  for (const x of [150, 838]) {
    poly([[x, 742], [x + 34, 742], [x + 26, 812], [x + 6, 812]], [110, 72, 44], INK, 5);
  }
  rrect(128, 330, 896, 640, 54, SOFA, INK, 7);
  rrect(160, 362, 864, 612, 42, SOFA_L, null, 0);
  rrect(176, 386, 462, 610, 36, SOFA, INK, 6); // left back cushion, intact
  poly([[560, 402], [842, 380], [858, 596], [584, 622]], SOFA, INK, 6); // right, slumped
  for (const [cx, cy] of [[250, 470], [330, 470], [405, 470], [650, 470], [730, 462], [800, 470]] as Pt[]) {
    ellipse(cx, cy, 9, 9, SOFA_D, null, 0);
  }
  rrect(128, 600, 896, 762, 30, SOFA_D, INK, 7); // seat base
  rrect(92, 478, 232, 748, 52, SOFA, INK, 7); // arms
  rrect(792, 478, 932, 748, 52, SOFA, INK, 7);
  ellipse(164, 505, 60, 43, SOFA_L, INK, 6);
  ellipse(860, 505, 60, 43, SOFA_L, INK, 6);
  rrect(216, 592, 486, 700, 30, CUSH, INK, 6); // left seat cushion, merely dented
  stroke([[240, 640], [462, 640]], CUSH_D, 4);
}

function drawExplodedCushion(): void {
  // the two torn halves of the burst seat cushion, flipped open
  poly([[640, 612], [806, 588], [820, 694], [668, 712], [622, 660]], CUSH, INK, 6);
  poly([[452, 620], [560, 600], [574, 706], [470, 714], [438, 664]], CUSH_D, INK, 6);
  // zigzag burst seam
  const seam: Pt[] = [];
  for (let i = 0; i < 13; i++) seam.push([462 + i * 27, 648 + (i % 2 ? 26 : -14)]);
  stroke(seam, INK, 6);
  // springs sprung from the tear
  for (const [sx, sy, hh] of [[520, 640, 64], [742, 626, 78]] as [number, number, number][]) {
    const pts: Pt[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      pts.push([sx + 20 * Math.sin(t * Math.PI * 6), sy - hh * t]);
    }
    stroke(pts, GREY, 6);
    ellipse(sx, sy - hh - 3, 14, 13, [162, 168, 178], INK, 4);
  }
  // the stuffing mound the dog is planted in
  for (const [cx, cy, r] of [
    [470, 668, 62], [560, 690, 72], [660, 688, 76], [752, 664, 60],
    [612, 648, 66], [512, 630, 48], [706, 624, 50],
  ] as [number, number, number][]) puff(cx, cy, r);
  // a torn cushion half blasted onto the floor, seam split wide
  poly([[238, 828], [398, 806], [428, 872], [268, 896]], CUSH, INK, 6);
  const floorSeam: Pt[] = [];
  for (let i = 0; i < 9; i++) floorSeam.push([258 + i * 18, 852 + (i % 2 ? 16 : -10)]);
  stroke(floorSeam, INK, 5);
  puff(336, 836, 40);
  // fabric scraps still airborne
  poly([[356, 250], [404, 228], [398, 272], [362, 282]], CUSH, INK, 5);
  poly([[872, 386], [916, 368], [912, 408], [878, 414]], CUSH_D, INK, 5);
}

// ---- scene, second half: the dog, the fluff storm, the denial --------------

function drawDog(): void {
  const cx = 612; // planted dead centre in the burst cushion
  // tail wagging innocently off to the side, motion arcs and all
  poly([[700, 700], [806, 660], [838, 700], [742, 748], [692, 734]], GOLD, INK, 6);
  ellipse(822, 682, 34, 34, GOLD_L, INK, 5);
  arc(812, 682, 86, 86, -50, 30, INK, 5);
  arc(812, 682, 116, 116, -45, 25, INK, 5);
  // sitting haunches and hind paws poking out of the stuffing
  ellipse(cx - 83, 654, 65, 94, GOLD, INK, 6);
  ellipse(cx + 83, 654, 65, 94, GOLD, INK, 6);
  ellipse(cx - 115, 733, 53, 27, GOLD_L, INK, 6);
  ellipse(cx + 115, 733, 53, 27, GOLD_L, INK, 6);
  for (const pxToe of [cx - 140, cx - 112, cx + 112, cx + 140]) {
    stroke([[pxToe, 724], [pxToe, 746]], INK, 4);
  }
  // upright, proud torso with a cream chest
  poly(
    [[cx - 104, 712], [cx - 96, 470], [cx - 52, 398],
     [cx + 52, 398], [cx + 96, 470], [cx + 104, 712]],
    GOLD, INK, 6,
  );
  ellipse(cx, 576, 66, 124, CREAM, null, 0);
  // front legs straight as columns, paws neat and tidy
  rrect(cx - 88, 540, cx - 34, 742, 24, GOLD, INK, 6);
  rrect(cx + 34, 540, cx + 88, 742, 24, GOLD, INK, 6);
  ellipse(cx - 59, 739, 37, 23, GOLD_L, INK, 6);
  ellipse(cx + 59, 739, 37, 23, GOLD_L, INK, 6);
  for (const pxToe of [cx - 72, cx - 48, cx + 48, cx + 72]) {
    stroke([[pxToe, 732], [pxToe, 752]], INK, 4);
  }
  // red collar and tag
  poly([[cx - 78, 404], [cx + 78, 404], [cx + 70, 442], [cx - 70, 442]], [178, 52, 52], INK, 5);
  ellipse(cx, 454, 17, 18, [250, 205, 84], INK, 5);
  ellipse(cx, 453, 5, 5, INK, null, 0);

  // head held high, floppy ears framing it
  const hy = 300;
  poly(
    [[cx - 96, hy - 78], [cx - 150, hy - 30], [cx - 138, hy + 96],
     [cx - 84, hy + 118], [cx - 66, hy + 10]],
    GOLD_D, INK, 6,
  );
  poly(
    [[cx + 96, hy - 78], [cx + 150, hy - 30], [cx + 138, hy + 96],
     [cx + 84, hy + 118], [cx + 66, hy + 10]],
    GOLD_D, INK, 6,
  );
  ellipse(cx, hy, 112, 118, GOLD, INK, 6);
  poly(
    [[cx - 34, hy - 112], [cx - 6, hy - 148], [cx + 12, hy - 114],
     [cx + 38, hy - 140], [cx + 44, hy - 104]],
    GOLD_L, INK, 5,
  ); // forehead tuft
  // muzzle, nose, and a flat unbothered mouth
  ellipse(cx, hy + 67, 62, 45, CREAM, INK, 5);
  ellipse(cx, hy + 46, 30, 20, INK, null, 0);
  ellipse(cx - 10, hy + 38, 8, 6, WHITE, null, 0);
  stroke([[cx, hy + 66], [cx, hy + 82]], INK, 5);
  stroke([[cx - 26, hy + 88], [cx + 26, hy + 88]], INK, 6);
  // eyes glancing sideways, away from the wreckage
  for (const ex of [cx - 52, cx + 52]) {
    ellipse(ex, hy - 21, 21, 23, WHITE, INK, 4);
    ellipse(ex - 9, hy - 28, 10, 13, INK, null, 0);
    ellipse(ex - 12, hy - 33, 4, 5, WHITE, null, 0);
  }
  // raised innocent brows
  arc(cx - 52, hy - 68, 30, 24, 200, 335, INK, 7);
  arc(cx + 52, hy - 68, 30, 24, 205, 340, INK, 7);
  // blush of pure innocence
  ellipse(cx - 85, hy + 44, 19, 14, PINK, null, 0, 0.75);
  ellipse(cx + 85, hy + 44, 19, 14, PINK, null, 0, 0.75);
  // one tuft of evidence stuck to an ear
  puff(cx - 128, hy + 66, 26);
}

function drawFluff(): void {
  // airborne puffs, denser near the blast, kept clear of face and bubble
  for (const [cx, cy, r] of [
    [300, 300, 30], [420, 210, 24], [500, 130, 20], [880, 300, 34],
    [920, 470, 28], [180, 470, 26], [250, 590, 22], [860, 600, 24],
    [380, 420, 20], [810, 420, 20], [150, 300, 22], [430, 520, 18],
  ] as [number, number, number][]) puff(cx, cy, r);
  // small drifting bits everywhere else
  let placed = 0;
  while (placed < 46) {
    const cx = 60 + rnd() * 904;
    const cy = 70 + rnd() * 690;
    if (cx > 540 && cy < 240) continue; // speech bubble
    if (Math.hypot(cx - 612, cy - 300) < 150) continue; // the face
    const r = 6 + rnd() * 9;
    ellipse(cx, cy, r, r * 0.75, FLUFF, INK, 2.5);
    placed++;
  }
  // drifts settled on the floor
  for (const [cx, cy, r] of [
    [210, 856, 56], [360, 906, 66], [700, 916, 72], [852, 852, 54],
    [520, 946, 58], [150, 940, 44], [906, 942, 46],
  ] as [number, number, number][]) puff(cx, cy, r, true);
  // fluff landed on the intact cushion and both armrests
  puff(330, 612, 34);
  puff(158, 500, 30);
  puff(862, 498, 32);
  // torn orange cushion flaps kicked out either side of the dog
  poly([[500, 606], [438, 636], [462, 664], [428, 692], [508, 700]], CUSH, INK, 6);
  poly([[724, 606], [792, 630], [766, 660], [804, 688], [722, 700]], CUSH_D, INK, 6);
  // foreground stuffing spilling over the seat edge around the paws,
  // burst zigzag seam still visible in front of the wreckage
  puff(452, 724, 46);
  puff(772, 724, 46);
  puff(612, 756, 40);
  const seam: Pt[] = [];
  for (let i = 0; i < 13; i++) seam.push([470 + i * 24, 700 + (i % 2 ? 18 : -12)]);
  stroke(seam, CUSH_D, 7);
  // one guilty tuft balanced beside the head
  puff(478, 196, 24);
}

// Hand-drawn 5x7 dot-matrix lettering, so the denial needs no font file.
const GLYPHS: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function dotText(text: string, cx: number, y: number, dot: number): void {
  const advance = dot * 6;
  let x = cx - (text.length * advance - dot) / 2;
  for (const ch of text) {
    const glyph = GLYPHS[ch] ?? GLYPHS[" "];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === "1") {
          ellipse(x + col * dot, y + row * dot, dot * 0.42, dot * 0.42, INK, null, 0);
        }
      }
    }
    x += advance;
  }
}

function drawSpeech(): void {
  // bubble top-right, clear of the face, tail pointing back at the mouth
  rrect(596, 28, 992, 198, 42, WHITE, INK, 7);
  poly([[724, 186], [690, 354], [790, 192]], WHITE, null, 0);
  stroke([[724, 186], [690, 354]], INK, 6);
  stroke([[690, 354], [790, 192]], INK, 6);
  dotText("I HAVE NO IDEA", 794, 52, 4.6);
  dotText("WHAT HAPPENED", 794, 100, 4.6);
  dotText("HERE.", 794, 148, 4.6);
}

function drawScene(): void {
  drawRoom();
  drawSofa();
  drawExplodedCushion();
  drawDog();
  drawFluff();
  drawSpeech();
}

// ---- PNG encoding (IHDR / IDAT / IEND, CRC32, zlib deflate) ----------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  out.set(data, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  // box-downsample the supersampled buffer to 1024x1024, filter byte 0 per row
  const raw = Buffer.alloc(OUT * (1 + OUT * 3));
  for (let y = 0; y < OUT; y++) {
    const row = y * (1 + OUT * 3);
    raw[row] = 0;
    for (let x = 0; x < OUT; x++) {
      for (let ch = 0; ch < 3; ch++) {
        let sum = 0;
        for (let dy = 0; dy < SS; dy++) {
          for (let dx = 0; dx < SS; dx++) {
            sum += px[(((y * SS + dy) * W) + x * SS + dx) * 3 + ch];
          }
        }
        raw[row + 1 + x * 3 + ch] = Math.round(sum / (SS * SS));
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(OUT, 0);
  ihdr.writeUInt32BE(OUT, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", new Uint8Array(0)),
  ]);
}

drawScene();
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), encodePng());
