// main.ts
// "Drones Over Kuwait" - front page of THE DAILY HERALD, Friday 27 November 2026.
// A single-file, dependency-free newspaper renderer: it paints a 1024x1024
// broadsheet front page pixel by pixel and writes it out as a PNG.
// Plain JavaScript for Node 22+ (standard library only). No network, no clock,
// no randomness: the same run always produces the same bytes.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const W = 1024;
const H = 1024;

// ---- palette ---------------------------------------------------------------
const PAPER = [246, 240, 224];
const INK = [26, 26, 22];
const RED = [178, 34, 28];
const SKY_TOP = [180, 196, 208];
const SKY_MID = [152, 174, 192];
const SKY_LOW = [124, 150, 172];
const SUN = [240, 220, 158];
const GROUND = [46, 48, 44];
const BLOCK = [30, 32, 36];
const WINDOW_LIT = [240, 200, 90];
const DISH = [214, 214, 206];
const DRONE = [28, 28, 30];
const FIRE = [228, 96, 24];
const EMBER = [214, 52, 18];
const SMOKE = [112, 112, 108];
const CLOUD = [226, 232, 236];

// ---- pixel buffer ----------------------------------------------------------
const img = Buffer.alloc(W * H * 4);

function px(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  img[i] = c[0];
  img[i + 1] = c[1];
  img[i + 2] = c[2];
  img[i + 3] = 255;
}

function fillRect(x, y, w, h, c) {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 4;
      img[i] = c[0];
      img[i + 1] = c[1];
      img[i + 2] = c[2];
      img[i + 3] = 255;
    }
  }
}

function hline(x, y, len, c) {
  if (len <= 0) return;
  for (let i = 0; i < len; i++) px(x + i, y, c);
}

function vline(x, y, len, c) {
  if (len <= 0) return;
  for (let i = 0; i < len; i++) px(x, y + i, c);
}

// Bresenham line, works in every octant.
function line(x0, y0, x1, y1, c) {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}

function frame(x, y, w, h, c, t) {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}

function fillCircle(cx, cy, r, c) {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    hline(cx - dx, cy + dy, dx * 2 + 1, c);
  }
}

function fillEllipse(cx, cy, rx, ry, c) {
  for (let dy = -ry; dy <= ry; dy++) {
    const f = 1 - (dy * dy) / (ry * ry);
    const dx = Math.floor(rx * Math.sqrt(Math.max(0, f)));
    hline(cx - dx, cy + dy, dx * 2 + 1, c);
  }
}

// Arc of a circle, angles in degrees, 0 = east, 90 = south (y grows downward).
function arc(cx, cy, r, a0, a1, c) {
  for (let a = a0; a <= a1; a++) {
    const t = (a * Math.PI) / 180;
    px(cx + Math.round(r * Math.cos(t)), cy + Math.round(r * Math.sin(t)), c);
  }
}

// Filled polygon from [x, y] vertices, scanline even-odd fill.
function fillPoly(pts, c) {
  let minY = H;
  let maxY = 0;
  for (const p of pts) {
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  for (let y = minY; y <= maxY; y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (a[1] === b[1]) continue;
      const lo = Math.min(a[1], b[1]);
      const hi = Math.max(a[1], b[1]);
      if (y < lo || y >= hi) continue;
      const t = (y - a[1]) / (b[1] - a[1]);
      xs.push(a[0] + t * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const sx = Math.ceil(xs[i]);
      const len = Math.floor(xs[i + 1]) - sx + 1;
      hline(sx, y, len, c);
    }
  }
}

// ---- bitmap type -----------------------------------------------------------
// Every glyph is a 5x7 grid, '#' = ink, '.' = empty. Uppercase, digits and the
// punctuation this front page needs. Hand-drawn for this page.
const FONT = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '..#..', '..#..', '.....', '..#..'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.#.#.', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '%': ['#...#', '#..#.', '...#.', '..#..', '.#...', '#..#.', '#...#'],
  '&': ['.###.', '#...#', '#...#', '.#.#.', '#.#..', '#.#..', '.##.#'],
  '+': ['.....', '..#..', '..#..', '.###.', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '.###.', '.....', '.###.', '.....', '.....'],
  '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
};

// ---- text ------------------------------------------------------------------
// One glyph cell is 6 units wide (5 ink + 1 gap) and 7 units tall.
function textWidth(str, s) {
  return str.length * 6 * s - s;
}

function drawGlyph(ch, x, y, s, c) {
  const g = FONT[ch] || FONT[' '];
  for (let r = 0; r < 7; r++) {
    const row = g[r];
    for (let col = 0; col < 5; col++) {
      if (row[col] === '#') fillRect(x + col * s, y + r * s, s, s, c);
    }
  }
}

function drawText(str, x, y, s, c, align) {
  let ox = x;
  if (align === 'center') ox = x - Math.floor(textWidth(str, s) / 2);
  else if (align === 'right') ox = x - textWidth(str, s);
  for (let i = 0; i < str.length; i++) {
    drawGlyph(str[i], ox + i * 6 * s, y, s, c);
  }
}

// Greedy word wrap: returns the lines that fit inside maxW pixels.
function wrap(str, maxW, s) {
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur === '' ? w : cur + ' ' + w;
    if (textWidth(test, s) <= maxW || cur === '') {
      cur = test;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// Draw a wrapped paragraph. Returns the y just below the last line.
function drawPara(str, x, y, maxW, s, c, gap) {
  const lines = wrap(str, maxW, s);
  const lh = 7 * s + gap;
  for (let i = 0; i < lines.length; i++) {
    drawText(lines[i], x, y + i * lh, s, c, 'left');
  }
  return y + lines.length * lh;
}

// ---- PNG encoder -----------------------------------------------------------
// Minimal encoder: filter-0 scanlines, zlib deflate, CRC32 table built once.
const CRC_TABLE = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    c = (CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8)) >>> 0;
  }
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  typeBuf.copy(out, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 8 + data.length);
  return out;
}

function encodePNG() {
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0;
    img.copy(raw, y * (1 + W * 4) + 1, y * W * 4, (y + 1) * W * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- illustration ----------------------------------------------------------
// A coastal radar station at dusk: skyline, two radar masts, drones overhead,
// and a burst of fire and smoke where a round came down. Panel: x 36..988.
function drawDrone(cx, cy, k) {
  fillEllipse(cx, cy, 9 * k, 4 * k, DRONE);
  line(cx - 12 * k, cy - 6 * k, cx - 3 * k, cy - 2 * k, DRONE);
  line(cx + 12 * k, cy - 6 * k, cx + 3 * k, cy - 2 * k, DRONE);
  hline(cx - 17 * k, cy - 8 * k, 11 * k, DRONE);
  hline(cx + 6 * k, cy - 8 * k, 11 * k, DRONE);
  fillRect(cx - 1, cy + 4 * k, 2, 2, RED);
}

function drawBurst(cx, cy) {
  for (let i = 0; i < 12; i++) {
    const a = (i * 30 * Math.PI) / 180;
    const len = i % 2 === 0 ? 30 : 18;
    const col = i % 2 === 0 ? FIRE : EMBER;
    line(cx, cy, cx + Math.round(len * Math.cos(a)), cy + Math.round(len * Math.sin(a)), col);
  }
  fillCircle(cx, cy, 13, FIRE);
  fillCircle(cx, cy, 7, EMBER);
  fillCircle(cx - 12, cy - 26, 13, SMOKE);
  fillCircle(cx + 10, cy - 32, 17, SMOKE);
  fillCircle(cx + 30, cy - 24, 12, SMOKE);
}

function drawScene() {
  // sky in three bands, pale at the top, deeper toward the horizon
  fillRect(36, 426, 952, 50, SKY_TOP);
  fillRect(36, 476, 952, 46, SKY_MID);
  fillRect(36, 522, 952, 44, SKY_LOW);
  // low sun and drifting cloud
  fillCircle(880, 456, 22, SUN);
  fillEllipse(190, 452, 46, 10, CLOUD);
  fillEllipse(215, 446, 30, 8, CLOUD);
  fillEllipse(560, 444, 40, 9, CLOUD);
  // ground strip
  fillRect(36, 532, 952, 34, GROUND);
  // city blocks on the left, a few windows lit
  const blocks = [
    [60, 54, 46], [118, 40, 64], [162, 62, 38], [228, 44, 56], [276, 58, 42],
  ];
  for (let b = 0; b < blocks.length; b++) {
    const bx = blocks[b][0];
    const bw = blocks[b][1];
    const bh = blocks[b][2];
    fillRect(bx, 532 - bh, bw, bh, BLOCK);
    for (let r = 0; r < Math.floor((bh - 8) / 12); r++) {
      for (let cc = 0; cc < Math.floor((bw - 8) / 12); cc++) {
        if ((r + cc + b) % 3 === 0) {
          fillRect(bx + 6 + cc * 12, 532 - bh + 6 + r * 12, 4, 5, WINDOW_LIT);
        }
      }
    }
  }
  // low skyline on the right, behind the radar
  fillRect(840, 506, 40, 26, BLOCK);
  fillRect(884, 514, 52, 18, BLOCK);
  fillRect(940, 510, 48, 22, BLOCK);
  // main radar mast with a tilted dish and broadcast arcs
  vline(700, 468, 64, INK);
  vline(704, 468, 64, INK);
  hline(692, 488, 20, INK);
  hline(692, 504, 20, INK);
  hline(692, 520, 20, INK);
  fillPoly([[676, 472], [702, 448], [716, 456], [692, 482]], DISH);
  line(676, 472, 702, 448, INK);
  line(702, 448, 716, 456, INK);
  line(716, 456, 692, 482, INK);
  line(692, 482, 676, 472, INK);
  line(694, 466, 684, 454, INK);
  fillRect(682, 452, 3, 3, INK);
  arc(702, 460, 26, -55, 55, INK);
  arc(702, 460, 36, -55, 55, INK);
  arc(702, 460, 46, -55, 55, INK);
  // smaller second radar
  vline(798, 500, 32, INK);
  vline(801, 500, 32, INK);
  fillPoly([[786, 502], [802, 486], [812, 492], [798, 508]], DISH);
  line(786, 502, 802, 486, INK);
  line(802, 486, 812, 492, INK);
  line(812, 492, 798, 508, INK);
  line(798, 508, 786, 502, INK);
  // drones in the sky
  drawDrone(170, 462, 1);
  drawDrone(330, 448, 1);
  drawDrone(470, 478, 2);
  drawDrone(770, 446, 1);
  // the hit: fire and smoke left of the mast
  drawBurst(620, 505);
  frame(36, 426, 952, 140, INK, 2);
}

// ---- front page ------------------------------------------------------------
function build() {
  fillRect(0, 0, W, H, PAPER);
  frame(16, 16, 992, 992, INK, 2);

  // masthead
  drawText('THE DAILY HERALD', 512, 40, 8, INK, 'center');
  drawText('EST. 1884', 36, 64, 1, INK, 'left');
  drawText('PRICE $1.00', 988, 64, 1, INK, 'right');
  fillRect(36, 106, 952, 3, RED);
  fillRect(36, 112, 952, 1, INK);
  drawText('FRIDAY, 27 NOVEMBER 2026', 512, 122, 2, INK, 'center');
  fillRect(36, 146, 952, 1, INK);

  // kicker, headline, deck
  drawText('IRAN BLAMED AS GULF TENSIONS SOAR', 512, 158, 3, RED, 'center');
  drawText('DRONES OVER', 512, 192, 11, INK, 'center');
  drawText('KUWAIT', 512, 277, 11, INK, 'center');
  drawText('IRANIAN DRONES HIT AN AIR-DEFENCE STATION IN KUWAIT,', 512, 368, 2, INK, 'center');
  drawText('KILLING TWO ITALIAN TECHNICIANS AS TENSIONS SOAR', 512, 388, 2, INK, 'center');
  fillRect(36, 414, 952, 1, INK);

  // illustration and caption
  drawScene();
  drawText("A RADAR STATION ON THE KUWAIT COAST AFTER THURSDAY'S STRIKE. (ILLUSTRATION)", 512, 572, 1, INK, 'center');
  fillRect(36, 590, 952, 1, INK);

  // lead story, left column
  drawText('THE STRIKE', 36, 600, 3, RED, 'left');
  let y = 630;
  y = drawPara('KUWAIT CITY - IRANIAN DRONES STRUCK AN AIR-DEFENCE STATION IN KUWAIT ON THURSDAY, KILLING TWO ITALIAN TECHNICIANS FROM RHEINMETALL WHO WERE SERVICING A SKYGUARD RADAR ANTENNA.', 36, y, 460, 2, INK, 3);
  y += 8;
  drawPara('KUWAIT AND ITALY BLAMED IRAN FOR THE ATTACK. TEHRAN DENIED ANY ROLE. THE STATION WAS DAMAGED BUT STILL OPERATING, OFFICIALS SAID.', 36, y, 460, 2, INK, 3);

  // divider
  vline(512, 600, 212, INK);

  // right column: The Hague, then trade
  drawText('THE HAGUE', 528, 600, 3, RED, 'left');
  y = 630;
  y = drawPara('FORMER PHILIPPINE PRESIDENT DUTERTE GOES ON TRIAL AT THE ICC ON MONDAY 30 NOVEMBER, CHARGED WITH 85 MURDERS. MORE THAN 500 VICTIMS ARE REPRESENTED.', 528, y, 460, 2, INK, 3);
  y += 10;
  drawText('TRADE WAR LOOMS', 528, y, 3, RED, 'left');
  y += 30;
  drawPara('WASHINGTON PROPOSED TARIFFS ON 14 ECONOMIES: CHINA 20%, VIETNAM UP TO 35%, INDIA UP TO 25%, THE EU AND JAPAN 15%. HEARING: 25 JANUARY.', 528, y, 460, 2, INK, 3);

  // bottom band: Spain, and the also-in-the-news box
  fillRect(36, 822, 952, 1, INK);
  drawText('SPAIN VOTES SUNDAY', 36, 834, 3, RED, 'left');
  drawPara("SPAIN HOLDS A SNAP ELECTION ON SUNDAY 29 NOVEMBER. THE CONSERVATIVE PEOPLE'S PARTY LEADS THE POLLS, AND THE FAR-RIGHT VOX PARTY COULD ENTER GOVERNMENT FOR THE FIRST TIME.", 36, 864, 600, 2, INK, 3);

  frame(660, 834, 328, 144, INK, 2);
  drawText('ALSO IN THE NEWS', 672, 844, 2, RED, 'left');
  let ay = 868;
  const items = [
    "MACY'S PARADE DELAYED BY STORM.",
    'WORLD PASSED 2C FOR SIX DAYS IN A ROW.',
    'NINE KILLED IN GAZA DESPITE CEASEFIRE.',
  ];
  for (const it of items) {
    fillRect(672, ay + 4, 6, 6, RED);
    ay = drawPara(it, 686, ay, 290, 2, INK, 2);
    ay += 5;
  }

  // footer: sources
  drawText('SOURCES: REUTERS, AP, CNN, BBC. ALL STORIES REPORTED 26-27 NOVEMBER 2026.', 512, 988, 1, INK, 'center');
}

// ---- entry point -----------------------------------------------------------
function main() {
  build();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'entry.png');
  const png = encodePNG();
  fs.writeFileSync(outPath, png);
  console.log('wrote ' + outPath + ' (' + png.length + ' bytes, ' + W + 'x' + H + ')');
}

main();
