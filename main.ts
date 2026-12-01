// Tiny Robot Coffee Buddy — Art Jam entry
// Draws one square PNG (1024x1024) of the cutest tiny robot buddy holding a
// cup of coffee, and writes it to /output/entry.png.
// Pure Node.js, zero dependencies: the PNG encoder is hand-rolled on zlib.

import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const INK = [91, 70, 54, 255]; // warm dark brown outline
const MINT = [127, 209, 185, 255]; // robot head
const MINT_DARK = [111, 199, 172, 255]; // robot body
const MINT_DEEP = [86, 178, 150, 255]; // feet / shading
const CREAM = [255, 246, 232, 255]; // belly + cup
const CHEEK = [255, 158, 158, 255];
const EYE_DARK = [58, 46, 42, 255];
const SCARF = [232, 106, 90, 255]; // cozy coral scarf
const SCARF_DARK = [206, 84, 70, 255];
const AMBER = [255, 179, 71, 255]; // antenna light
const COFFEE = [138, 90, 51, 255];
const LATTE = [245, 227, 200, 255];
const TABLE = [224, 169, 109, 255];
const TABLE_DARK = [198, 142, 84, 255];

// ---------------------------------------------------------------- canvas
const buf = Buffer.alloc(W * H * 4);

function setPx(x: number, y: number, c: number[]): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) return;
  const o = (iy * W + ix) * 4;
  const a = c[3] / 255;
  buf[o] = Math.round(c[0] * a + buf[o] * (1 - a));
  buf[o + 1] = Math.round(c[1] * a + buf[o + 1] * (1 - a));
  buf[o + 2] = Math.round(c[2] * a + buf[o + 2] * (1 - a));
  buf[o + 3] = 255;
}

function fillCircle(cx: number, cy: number, r: number, c: number[]): void {
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(W - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(H - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) setPx(x, y, c);
    }
  }
}

function fillEllipse(cx: number, cy: number, rx: number, ry: number, c: number[]): void {
  const x0 = Math.max(0, Math.floor(cx - rx));
  const x1 = Math.min(W - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry));
  const y1 = Math.min(H - 1, Math.ceil(cy + ry));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) setPx(x, y, c);
    }
  }
}

function fillRect(x: number, y: number, w: number, h: number, c: number[]): void {
  const x0 = Math.max(0, Math.floor(x));
  const x1 = Math.min(W - 1, Math.ceil(x + w));
  const y0 = Math.max(0, Math.floor(y));
  const y1 = Math.min(H - 1, Math.ceil(y + h));
  for (let yy = y0; yy <= y1; yy++) {
    for (let xx = x0; xx <= x1; xx++) setPx(xx, yy, c);
  }
}

// Filled rounded rectangle.
function roundRect(x: number, y: number, w: number, h: number, r: number, c: number[]): void {
  fillRect(x + r, y, w - 2 * r, h, c);
  fillRect(x, y + r, w, h - 2 * r, c);
  fillCircle(x + r, y + r, r, c);
  fillCircle(x + w - r, y + r, r, c);
  fillCircle(x + r, y + h - r, r, c);
  fillCircle(x + w - r, y + h - r, r, c);
}

// Rounded-rectangle outline of thickness t (drawn as a stroked ring).
function roundRectOutline(x: number, y: number, w: number, h: number, r: number, t: number, c: number[]): void {
  const half = t / 2;
  // Top and bottom edges.
  fillRect(x + r, y - half, w - 2 * r, t, c);
  fillRect(x + r, y + h - half, w - 2 * r, t, c);
  // Left and right edges.
  fillRect(x - half, y + r, t, h - 2 * r, c);
  fillRect(x + w - half, y + r, t, h - 2 * r, c);
  // Corner arcs.
  for (let a = 0; a <= 90; a += 2) {
    const rad = (a * Math.PI) / 180;
    const dx = Math.cos(rad) * r;
    const dy = Math.sin(rad) * r;
    fillCircle(x + r + dx, y + r - dy, half, c); // top-left
    fillCircle(x + w - r - dx, y + r - dy, half, c); // top-right
    fillCircle(x + r + dx, y + h - r + dy, half, c); // bottom-left
    fillCircle(x + w - r - dx, y + h - r + dy, half, c); // bottom-right
  }
}

// Thick line segment (round caps) via sampled circles.
function thickLine(x0: number, y0: number, x1: number, y1: number, t: number, c: number[]): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(len / 2));
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    fillCircle(x0 + (x1 - x0) * s, y0 + (y1 - y0) * s, t / 2, c);
  }
}

// Quadratic bezier sampled as a thick line.
function curve(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, t: number, c: number[]): void {
  const steps = 48;
  let px = x0;
  let py = y0;
  for (let i = 1; i <= steps; i++) {
    const s = i / steps;
    const u = 1 - s;
    const x = u * u * x0 + 2 * u * s * cx + s * s * x1;
    const y = u * u * y0 + 2 * u * s * cy + s * s * y1;
    thickLine(px, py, x, y, t, c);
    px = x;
    py = y;
  }
}

// Arc (part of a circle outline) as a thick line.
function arc(cx: number, cy: number, r: number, a0: number, a1: number, t: number, c: number[]): void {
  const steps = 40;
  let px = cx + Math.cos(a0) * r;
  let py = cy + Math.sin(a0) * r;
  for (let i = 1; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    thickLine(px, py, x, y, t, c);
    px = x;
    py = y;
  }
}

// Simple polygon fill (scanline).
function polygon(points: [number, number][], c: number[]): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of points) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[(i + 1) % points.length];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) setPx(x, y, c);
    }
  }
}

// ------------------------------------------------------- tiny 5x7 pixel font
// Only the letters the name plate needs. Rows are 5 bits wide, top to bottom.
const FONT: Record<string, string[]> = {
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  Y: ["10001", "10001", "10001", "01110", "00100", "00100", "00100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function drawText(text: string, cx: number, cy: number, scale: number, c: number[]): void {
  const charW = 6 * scale;
  const totalW = text.length * charW - scale;
  let x = cx - totalW / 2;
  const y0 = cy - (7 * scale) / 2;
  for (const ch of text) {
    const glyph = FONT[ch] ?? FONT[" "];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === "1") {
          fillRect(x + col * scale, y0 + row * scale, scale, scale, c);
        }
      }
    }
    x += charW;
  }
}

// ------------------------------------------------------------------ scene
// Warm vertical gradient background.
for (let y = 0; y < H; y++) {
  const t = y / H;
  const r = Math.round(255 - 18 * t);
  const g = Math.round(232 - 62 * t);
  const b = Math.round(201 - 76 * t);
  fillRect(0, y, W, 1, [r, g, b, 255]);
}

// Soft sun glow behind the robot.
fillCircle(512, 430, 380, [255, 246, 220, 110]);
fillCircle(512, 430, 300, [255, 246, 220, 110]);

// Gentle bokeh dots.
fillCircle(150, 220, 26, [255, 255, 255, 70]);
fillCircle(880, 180, 20, [255, 255, 255, 70]);
fillCircle(920, 420, 14, [255, 255, 255, 60]);
fillCircle(110, 480, 16, [255, 255, 255, 60]);
fillCircle(820, 300, 10, [255, 255, 255, 60]);

// Wooden table band at the bottom.
fillRect(0, 800, W, H - 800, TABLE);
fillRect(0, 800, W, 8, TABLE_DARK);
fillRect(0, 900, W, 4, [TABLE_DARK[0], TABLE_DARK[1], TABLE_DARK[2], 90]);

// Soft shadow under the robot.
fillEllipse(512, 892, 260, 30, [120, 70, 40, 70]);

// ---- left arm waving (behind body, drawn first) ----
thickLine(372, 680, 300, 580, 34, INK);
thickLine(372, 680, 300, 580, 24, MINT_DARK);
fillCircle(296, 566, 32, INK);
fillCircle(296, 566, 24, MINT_DARK);
// Waving mitten fingers: three little bumps on the hand.
fillCircle(276, 540, 12, MINT_DARK);
fillCircle(296, 532, 12, MINT_DARK);
fillCircle(316, 540, 12, MINT_DARK);

// ---- feet ----
fillEllipse(446, 872, 48, 24, INK);
fillEllipse(446, 872, 40, 17, MINT_DEEP);
fillEllipse(578, 872, 48, 24, INK);
fillEllipse(578, 872, 40, 17, MINT_DEEP);

// ---- body ----
roundRect(352, 606, 320, 258, 62, INK);
roundRect(360, 614, 304, 242, 56, MINT_DARK);
// Belly panel.
roundRect(412, 664, 200, 158, 44, INK);
roundRect(419, 671, 186, 144, 38, CREAM);
// Tiny coffee-bean emblem on the belly.
fillEllipse(512, 743, 34, 46, COFFEE);
curve(512, 704, 528, 743, 512, 782, 7, LATTE);

// ---- scarf ----
roundRect(344, 556, 336, 62, 30, SCARF_DARK);
roundRect(350, 562, 324, 50, 26, SCARF);
// Scarf knot + fluttering tails on the robot's right.
fillCircle(668, 587, 30, SCARF_DARK);
fillCircle(668, 587, 22, SCARF);
polygon(
  [
    [684, 580],
    [752, 556],
    [758, 586],
    [700, 606],
  ],
  SCARF,
);
polygon(
  [
    [684, 596],
    [736, 612],
    [728, 640],
    [688, 618],
  ],
  SCARF_DARK,
);

// ---- head ears ----
fillCircle(322, 400, 36, INK);
fillCircle(322, 400, 27, MINT);
fillCircle(702, 400, 36, INK);
fillCircle(702, 400, 27, MINT);

// ---- antenna ----
thickLine(512, 256, 512, 176, 14, INK);
thickLine(512, 256, 512, 176, 7, MINT_DARK);
fillCircle(512, 154, 30, INK);
fillCircle(512, 154, 22, AMBER);
fillCircle(505, 147, 7, [255, 255, 255, 230]);

// ---- head ----
roundRect(322, 250, 380, 312, 92, INK);
roundRect(330, 258, 364, 296, 86, MINT);
// Soft highlight on the head.
fillEllipse(420, 300, 70, 34, [255, 255, 255, 60]);

// ---- happy eyebrows ----
arc(437, 372, 46, Math.PI * 1.15, Math.PI * 1.85, 9, INK);
arc(587, 372, 46, Math.PI * 1.15, Math.PI * 1.85, 9, INK);

// ---- eyes: big, bright, looking at the coffee ----
fillEllipse(437, 412, 54, 64, INK);
fillEllipse(437, 412, 46, 56, [255, 255, 255, 255]);
fillEllipse(587, 412, 54, 64, INK);
fillEllipse(587, 412, 46, 56, [255, 255, 255, 255]);
fillCircle(447, 420, 25, EYE_DARK);
fillCircle(597, 420, 25, EYE_DARK);
fillCircle(438, 408, 9, [255, 255, 255, 255]);
fillCircle(588, 408, 9, [255, 255, 255, 255]);

// ---- blush cheeks ----
fillEllipse(396, 492, 36, 21, [...CHEEK.slice(0, 3), 200]);
fillEllipse(628, 492, 36, 21, [...CHEEK.slice(0, 3), 200]);

// ---- open happy smile: one clean U-shaped arc, no tongue ----
// (v1's tongue blob overlapped the arc's middle and read as a "w")
arc(512, 466, 46, Math.PI * 0.2, Math.PI * 0.8, 9, INK);

// ---- right arm reaching to the cup (in front of body) ----
thickLine(656, 680, 726, 706, 34, INK);
thickLine(656, 680, 726, 706, 24, MINT_DARK);

// ---- coffee cup, held up beside the robot ----
const cupX = 742;
const cupY = 600;
// Steam curls.
curve(cupX + 22, cupY - 8, cupX + 6, cupY - 34, cupX + 26, cupY - 58, 8, [255, 255, 255, 170]);
curve(cupX + 62, cupY - 8, cupX + 78, cupY - 34, cupX + 58, cupY - 58, 8, [255, 255, 255, 170]);
// Handle: a real ring, not a filled disc (v1's filled handle read as a
// solid tan coin). Drawn as a thick arc stroke in outline colour.
arc(cupX + 110, cupY + 66, 22, -Math.PI * 0.45, Math.PI * 0.45, 13, INK);
// Cup body.
polygon(
  [
    [cupX, cupY],
    [cupX + 118, cupY],
    [cupX + 106, cupY + 138],
    [cupX + 12, cupY + 138],
  ],
  INK,
);
polygon(
  [
    [cupX + 8, cupY + 8],
    [cupX + 110, cupY + 8],
    [cupX + 100, cupY + 130],
    [cupX + 18, cupY + 130],
  ],
  CREAM,
);
// Coffee surface with a latte heart (bigger, proper heart shape).
fillEllipse(cupX + 59, cupY + 12, 50, 12, COFFEE);
heart(cupX + 59, cupY + 2, 11, LATTE);
// Hand gripping the cup.
fillCircle(cupX + 6, cupY + 76, 26, INK);
fillCircle(cupX + 6, cupY + 76, 18, MINT_DARK);

// ---- floating hearts for extra charm ----
function heart(cx: number, cy: number, s: number, c: number[]): void {
  fillCircle(cx - s * 0.45, cy - s * 0.25, s * 0.55, c);
  fillCircle(cx + s * 0.45, cy - s * 0.25, s * 0.55, c);
  polygon(
    [
      [cx - s, cy - s * 0.1],
      [cx + s, cy - s * 0.1],
      [cx, cy + s],
    ],
    c,
  );
}
heart(168, 330, 22, [232, 106, 90, 220]);
heart(872, 540, 17, [232, 106, 90, 200]);
heart(140, 640, 14, [232, 106, 90, 180]);

// ---- coffee beans resting on the table (v2: grounds the scene) ----
function bean(cx: number, cy: number, s: number): void {
  fillEllipse(cx, cy, s, s * 1.3, COFFEE);
  curve(cx, cy - s * 0.9, cx + s * 0.45, cy, cx, cy + s * 0.9, 4, LATTE);
}
bean(220, 852, 15);
bean(812, 868, 13);
bean(268, 900, 11);

// Sparkle by the antenna light.
fillCircle(560, 116, 5, [255, 255, 255, 220]);
fillCircle(578, 138, 3, [255, 255, 255, 200]);

// ---- name plate ----
roundRect(302, 918, 420, 66, 32, INK);
roundRect(309, 925, 406, 52, 27, CREAM);
drawText("COFFEE BUDDY", 512, 952, 4, INK);

// ---------------------------------------------------------------- PNG encode
const crcTable: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0; // filter: none
  buf.copy(raw, y * (1 + W * 4) + 1, y * W * 4, (y + 1) * W * 4);
}
const idat = deflateSync(raw, { level: 9 });

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", idat),
  chunk("IEND", Buffer.alloc(0)),
]);

// ------------------------------------------------------------ write output
// Empty /output's CONTENTS only — never remove the /output directory itself.
const outDir = "/output";
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(`${outDir}/${entry}`, { recursive: true, force: true });
}
writeFileSync(`${outDir}/entry.png`, png);
console.log(`wrote ${outDir}/entry.png (${png.length} bytes, ${W}x${H})`);
