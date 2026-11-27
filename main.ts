// news-image-20261127 — "Drones Over Kuwait"
// A newspaper front page summing up Friday 27 November 2026.
// Drawn entirely in code: a flat RGB canvas, a hand-built 5x7 bitmap font,
// rectangles, lines, circles and triangles, packed into a PNG by hand
// (CRC32 + zlib deflate). Node 22, standard library only, no network,
// no randomness, no clock — identical bytes on every run.
//
// Stories (verified 27 Nov 2026 against Reuters, CNN, BBC, WSJ):
//  LEAD  Iranian drones hit an air-defence station in Kuwait on Thursday,
//        killing two Italian Rheinmetall technicians servicing Skyguard
//        radar antennas; Kuwait and Italy blame Iran, Tehran denies it.
//  THE HAGUE  Ex-president Duterte goes on trial at the ICC on Monday
//        30 Nov, charged with 85 murders in his drug war.
//  TRADE  US proposes tariffs on 14 economies: China 20%, Vietnam up
//        to 35%, India up to 25%, EU and Japan 15%; hearing 25 Jan.
//  SPAIN  Snap election on Sunday 29 Nov: People's Party ahead in
//        polls, far-right Vox could enter government for the first time.
//  ALSO  Macy's Thanksgiving parade postponed by storm, a first in
//        100 years; world tops 2C above pre-industrial for six days
//        running, a first; Israeli strikes kill nine in Gaza.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ------------------------------------------------------------------ palette
const PAPER = [246, 241, 231];
const INK = [22, 22, 22];
const NAVY = [16, 28, 52];
const NIGHT = [24, 38, 68];
const RED = [178, 30, 40];
const DARKRED = [140, 24, 32];
const GOLD = [198, 158, 38];
const GREY = [105, 105, 100];
const CREAM = [228, 221, 206];
const WHITE = [255, 255, 255];
const ORANGE = [216, 108, 22];
const AMBER = [240, 166, 42];
const SMOKE = [150, 148, 140];
const STEEL = [96, 112, 138];

// ------------------------------------------------------------- pixel canvas
const canvas = new Uint8Array(W * H * 3);

function px(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  canvas[i] = c[0];
  canvas[i + 1] = c[1];
  canvas[i + 2] = c[2];
}

function fillRect(x, y, w, h, c) {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      canvas[i] = c[0];
      canvas[i + 1] = c[1];
      canvas[i + 2] = c[2];
    }
  }
}

function hline(x, y, w, c) {
  fillRect(x, y, w, 1, c);
}

function vline(x, y, h, c) {
  fillRect(x, y, 1, h, c);
}

// Bresenham line, for the radar mast, dishes and chart ticks.
function line(x0, y0, x1, y1, c) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function disc(cx, cy, r, c) {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r) px(cx + x, cy + y, c);
    }
  }
}

// Filled triangle by scanlines (used for smoke and the radar dish).
function tri(x0, y0, x1, y1, x2, y2, c) {
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs = [];
    const edges = [
      [x0, y0, x1, y1],
      [x1, y1, x2, y2],
      [x2, y2, x0, y0],
    ];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
    }
    if (xs.length < 2) continue;
    const a = Math.min(...xs);
    const b = Math.max(...xs);
    for (let x = Math.ceil(a); x <= Math.floor(b); x++) px(x, y, c);
  }
}

// ------------------------------------------- 5x7 bitmap font (own drawing)
// Each glyph is 7 rows; each row is a 5-bit number, bit 4 = leftmost pixel.
// Only capitals are needed: every string in the image is upper-cased first.
const FONT = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
};

// ------------------------------------------------- digits and punctuation
FONT["0"] = [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e];
FONT["1"] = [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e];
FONT["2"] = [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f];
FONT["3"] = [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e];
FONT["4"] = [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02];
FONT["5"] = [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e];
FONT["6"] = [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e];
FONT["7"] = [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08];
FONT["8"] = [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e];
FONT["9"] = [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c];
FONT["."] = [0x00, 0x00, 0x00, 0x00, 0x00, 0x0c, 0x0c];
FONT[","] = [0x00, 0x00, 0x00, 0x00, 0x0c, 0x04, 0x08];
FONT[":"] = [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x0c, 0x00];
FONT[";"] = [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x04, 0x08];
FONT["'"] = [0x04, 0x04, 0x08, 0x00, 0x00, 0x00, 0x00];
FONT["-"] = [0x00, 0x00, 0x00, 0x0e, 0x00, 0x00, 0x00];
FONT["("] = [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02];
FONT[")"] = [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08];
FONT["/"] = [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10];
FONT["%"] = [0x19, 0x1a, 0x02, 0x04, 0x08, 0x15, 0x13];
FONT["+"] = [0x00, 0x04, 0x04, 0x0e, 0x04, 0x04, 0x00];
FONT["&"] = [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d];
FONT["!"] = [0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04];
FONT["?"] = [0x0e, 0x11, 0x01, 0x06, 0x04, 0x00, 0x04];
FONT["\""] = [0x0a, 0x0a, 0x0a, 0x00, 0x00, 0x00, 0x00];
FONT["\u00b7"] = [0x00, 0x00, 0x0c, 0x0c, 0x00, 0x00, 0x00]; // middle dot
FONT[" "] = [0, 0, 0, 0, 0, 0, 0];

// ------------------------------------------------------------ text drawing
// One glyph cell is 6 units wide (5 + 1 spacing), 7 units tall.
function charWidth(scale) {
  return 6 * scale;
}

function textWidth(text, scale) {
  return text.length * charWidth(scale) - scale;
}

function drawChar(x, y, ch, scale, c) {
  const g = FONT[ch];
  if (!g) return;
  for (let row = 0; row < 7; row++) {
    const bits = g[row];
    for (let col = 0; col < 5; col++) {
      if (bits & (1 << (4 - col))) {
        fillRect(x + col * scale, y + row * scale, scale, scale, c);
      }
    }
  }
}

function drawText(x, y, text, scale, c) {
  const upper = text.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    drawChar(x + i * charWidth(scale), y, upper[i], scale, c);
  }
}

function drawTextCentered(cx, y, text, scale, c) {
  drawText(cx - Math.floor(textWidth(text, scale) / 2), y, text, scale, c);
}

// Greedy word wrap: returns lines that fit maxWidth pixels at this scale.
// Long words are hard-split so nothing ever overflows the column.
function wrapText(text, maxWidth, scale) {
  const words = text.toUpperCase().split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? cur + " " + w : w;
    if (textWidth(trial, scale) <= maxWidth) {
      cur = trial;
      continue;
    }
    if (cur) lines.push(cur);
    // Hard-split an over-long single word.
    let rest = w;
    const perLine = Math.max(1, Math.floor((maxWidth + scale) / charWidth(scale)));
    while (textWidth(rest, scale) > maxWidth) {
      lines.push(rest.slice(0, perLine));
      rest = rest.slice(perLine);
    }
    cur = rest;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawWrapped(x, y, text, maxWidth, scale, c, leading) {
  const lines = wrapText(text, maxWidth, scale);
  const lh = leading || Math.round(9 * scale);
  for (let i = 0; i < lines.length; i++) {
    drawText(x, y + i * lh, lines[i], scale, c);
  }
  return lines.length;
}

// ------------------------------------------------------------------ masthead
function drawMasthead() {
  drawTextCentered(512, 26, "THE WORLD TODAY", 8, INK);
  fillRect(36, 92, 952, 5, RED);
  drawTextCentered(512, 106, "FRIDAY 27 NOVEMBER 2026", 3, INK);
  fillRect(36, 130, 952, 2, INK);
}

// ------------------------------------------------- lead: Kuwait radar site
function drawNightScene(x, y, w, h) {
  fillRect(x, y, w, h, NIGHT);
  // Stars (fixed positions, no randomness).
  const stars = [
    [18, 22], [52, 48], [90, 16], [128, 60], [168, 28], [205, 52],
    [246, 20], [284, 44], [40, 92], [150, 96], [232, 84], [300, 96],
    [66, 130], [196, 128], [262, 140], [110, 150],
  ];
  for (const [sx, sy] of stars) disc(x + sx, y + sy, 2, WHITE);
  // Moon.
  disc(x + 268, y + 44, 17, AMBER);
  disc(x + 262, y + 40, 15, NIGHT);
  // Distant skyline, low and dark.
  fillRect(x, y + h - 96, 44, 96, NAVY);
  fillRect(x + 52, y + h - 120, 36, 120, NAVY);
  fillRect(x + 252, y + h - 108, 40, 108, NAVY);
  fillRect(x + 296, y + h - 84, 28, 84, NAVY);
  // The air-defence station: radar mast with a tilted dish, antenna panels.
  const base = y + h - 40;
  const mx = x + 150;
  // Mast.
  fillRect(mx - 8, base - 190, 16, 190, STEEL);
  // Cross braces on the mast.
  line(mx - 8, base - 170, mx + 8, base - 130, INK);
  line(mx + 8, base - 170, mx - 8, base - 130, INK);
  line(mx - 8, base - 110, mx + 8, base - 70, INK);
  line(mx + 8, base - 110, mx - 8, base - 70, INK);
  // Radar dish, tilted up-left, catching the blast.
  tri(mx - 52, base - 196, mx + 6, base - 236, mx + 10, base - 182, WHITE);
  line(mx, base - 190, mx - 24, base - 214, STEEL);
  // Detection antenna panels on a second, shorter tower.
  const ax = x + 252;
  fillRect(ax - 6, base - 120, 12, 120, STEEL);
  fillRect(ax - 30, base - 138, 60, 26, WHITE);
  fillRect(ax - 24, base - 132, 48, 4, INK);
  fillRect(ax - 24, base - 122, 48, 4, INK);
  // Blast glow where the drone hit the dish + smoke drifting right.
  disc(mx - 20, base - 210, 26, ORANGE);
  disc(mx - 20, base - 210, 15, AMBER);
  disc(mx + 22, base - 236, 18, SMOKE);
  disc(mx + 56, base - 252, 22, SMOKE);
  disc(mx + 92, base - 264, 16, SMOKE);
  // Two incoming drones, small and dark, red eyes.
  fillRect(x + 30, y + 150, 22, 5, INK);
  disc(x + 41, y + 152, 4, RED);
  fillRect(x + 26, y + 146, 4, 4, INK);
  fillRect(x + 56, y + 146, 4, 4, INK);
  fillRect(x + 96, y + 118, 22, 5, INK);
  disc(x + 107, y + 120, 4, RED);
  fillRect(x + 92, y + 114, 4, 4, INK);
  fillRect(x + 122, y + 114, 4, 4, INK);
  // Ground line and caption.
  fillRect(x, base, w, 2, GOLD);
  drawText(x + 12, y + h - 30, "AIR-DEFENCE STATION, KUWAIT", 2, WHITE);
}

function drawLead() {
  const lx = 36;
  drawText(lx, 148, "MIDDLE EAST - LEAD STORY", 2, RED);
  drawWrapped(lx, 178, "DRONES KILL TWO IN KUWAIT", 600, 6, INK, 54);
  drawWrapped(
    lx, 352,
    "IRANIAN DRONES HIT AN AIR-DEFENCE STATION IN KUWAIT ON THURSDAY, " +
    "KILLING TWO ITALIAN TECHNICIANS WHO WERE SERVICING ITS RADAR " +
    "ANTENNAS. KUWAIT AND ITALY BLAME IRAN; TEHRAN DENIES ANY ROLE.",
    600, 2, INK, 20
  );
  // The casualty figure, big and red.
  drawText(lx, 468, "2", 9, RED);
  drawText(lx + 116, 476, "KILLED IN THE", 2, INK);
  drawText(lx + 116, 496, "KUWAIT DRONE STRIKE", 2, INK);
  drawText(lx + 116, 516, "2 MORE WOUNDED, SKYGUARD HIT", 2, GREY);
  drawNightScene(664, 146, 324, 402);
}

// ------------------------------------------------------------ three columns
function drawColumn(x, kicker, big, headline, body) {
  drawText(x, 580, kicker, 2, RED);
  drawText(x, 606, big, 7, INK);
  const headLines = drawWrapped(x, 668, headline, 304, 3, INK, 30);
  drawWrapped(x, 668 + headLines * 30 + 8, body, 304, 2, INK, 19);
}

function drawColumns() {
  drawColumn(
    36, "THE HAGUE", "MONDAY",
    "DUTERTE FACES ICC TRIAL ON MONDAY",
    "THE EX-PHILIPPINE PRESIDENT, 81, IS CHARGED WITH 85 MURDERS IN " +
    "HIS DRUG WAR; OVER 500 VICTIMS WILL BE REPRESENTED. THE TRIAL " +
    "RUNS INTO 2027."
  );
  drawColumn(
    360, "TRADE", "14",
    "US PROPOSES TARIFFS ON 14 ECONOMIES",
    "CHINA FACES 20%, VIETNAM UP TO 35% AND INDIA UP TO 25%, WHILE " +
    "THE EU AND JAPAN FACE 15%. NOTHING TAKES EFFECT BEFORE THE " +
    "HEARING ON 25 JANUARY."
  );
  drawColumn(
    684, "SPAIN", "SUNDAY",
    "SPAIN VOTES IN SNAP ELECTION ON SUNDAY",
    "POLLS PUT THE CONSERVATIVE PEOPLE'S PARTY AHEAD; THE FAR-RIGHT " +
    "VOX COULD ENTER GOVERNMENT FOR THE FIRST TIME."
  );
  vline(348, 580, 292, CREAM);
  vline(672, 580, 292, CREAM);
}

// ------------------------------------------------------------ also today
function drawAlsoToday() {
  drawText(36, 898, "ALSO TODAY", 2, RED);
  drawWrapped(
    36, 922,
    "MACY'S THANKSGIVING PARADE POSTPONED BY STORM - A FIRST IN 100 YEARS.",
    304, 2, INK, 19
  );
  drawWrapped(
    360, 922,
    "WORLD TOPS 2C ABOVE PRE-INDUSTRIAL LEVEL FOR SIX DAYS RUNNING - A FIRST.",
    304, 2, INK, 19
  );
  drawWrapped(
    684, 922,
    "ISRAELI STRIKES KILL NINE IN GAZA'S DEIR AL-BALAH DESPITE CEASEFIRE.",
    304, 2, INK, 19
  );
  drawTextCentered(
    512, 994,
    "SOURCES: REUTERS - AP - CNN - BBC - ALL STORIES REPORTED 26-27 NOV 2026",
    2, GREY
  );
}

// -------------------------------------------------------------------- page
function drawPage() {
  fillRect(0, 0, W, H, PAPER);
  drawMasthead();
  drawLead();
  fillRect(36, 564, 952, 3, INK);
  drawColumns();
  fillRect(36, 884, 952, 2, INK);
  drawAlsoToday();
}

// ------------------------------------------------------------- PNG encoding
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePNG() {
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 3 + 1)] = 0; // filter: none
    raw.set(canvas.subarray(y * W * 3, (y + 1) * W * 3), y * (W * 3 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --------------------------------------------------------------------- main
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
fs.mkdirSync(outDir, { recursive: true });
drawPage();
fs.writeFileSync(path.join(outDir, "entry.png"), encodePNG());
console.log("wrote " + path.join(outDir, "entry.png"));
