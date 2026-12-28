#!/usr/bin/env node
/**
 * Draws the loading pictures (src/components/states/loaders/*.ts): grey outlines of the product list, the search
 * results and the product page with a soft blue light sweeping across, each a GIF as text. The app reads one only when
 * it is first shown (LoadingPicture.tsx), so they cost nothing at launch and are never downloaded.
 * Needs ffmpeg:  node scripts/brand/loaders.cjs
 */
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { execFileSync } = require("node:child_process");
const { PNG } = require("pngjs");

const S = 1.5, FRAMES = 16, FPS = 14;
const BASE = [230, 234, 240], LIGHT = [243, 247, 253], LEVELS = 6;
const box = (x, y, w, h, r = 4) => ({ x, y, w, h, r });
const ring = (x, y, w, h, r) => ({ x, y, w, h, r, line: 1 });

/** A product card, as the app draws it: photo, two lines of name, price and the round add button. */
const card = (x, y) => [ring(x, y, 175, 296, 8), box(x + 10, y + 10, 155, 155, 6), box(x + 10, y + 180, 150, 11), box(x + 10, y + 199, 112, 11), box(x + 10, y + 218, 70, 11), box(x + 10, y + 258, 74, 14), box(x + 131, y + 248, 34, 34, 17)];
const cards = (top, rows) => Array.from({ length: rows }, (_, i) => [...card(14, top + i * 308), ...card(201, top + i * 308)]).flat();
/** The narrower card beside the list's column: photo, brand, two lines of name, stock, stars, price and add button. */
const listCard = (x, y) => [ring(x, y, 145, 291, 12), box(x + 1, y + 1, 143, 144, 11), box(x + 9, y + 156, 48, 9), box(x + 9, y + 178, 124, 11), box(x + 9, y + 196, 92, 11), box(x + 9, y + 217, 66, 16, 8), box(x + 9, y + 243, 88, 10), box(x + 9, y + 266, 78, 15), box(x + 102, y + 249, 34, 34, 9)];
const PICTURES = {
  plp: { w: 310, h: 900, shapes: Array.from({ length: 3 }, (_, i) => [...listCard(6, i * 300), ...listCard(159, i * 300)]).flat() },
  search: { h: 936, shapes: [box(16, 14, 190, 14), box(16, 38, 96, 11), box(290, 12, 84, 34, 17), ...cards(66, 3)] },
  pdp: {
    h: 844,
    // Where the page's own brand, name, share button, price, stock and description stand.
    shapes: [box(0, 0, 390, 390, 0), box(16, 416, 64, 11), box(16, 444, 270, 17), box(16, 472, 150, 17), ring(330, 412, 44, 44, 22), box(344, 426, 16, 16, 4),
      box(16, 509, 112, 23), box(138, 520, 48, 10), box(16, 550, 70, 11), box(16, 583, 358, 11), box(16, 604, 340, 11), box(16, 625, 350, 11), box(16, 646, 330, 11), box(16, 667, 210, 11)],
  },
};

const inside = ({ x, y, w, h, r }, px, py) => {
  if (px < x || py < y || px >= x + w || py >= y + h) return false;
  const dx = Math.max(x + r - px, px - (x + w - r), 0), dy = Math.max(y + r - py, py - (y + h - r), 0);
  return dx * dx + dy * dy <= r * r || (dx === 0 || dy === 0);
};
const covers = (s, px, py) => inside(s, px, py) && !(s.line && inside({ x: s.x + s.line, y: s.y + s.line, w: s.w - 2 * s.line, h: s.h - 2 * s.line, r: s.r - s.line }, px, py));

for (const [name, { w: W = 390, h, shapes }] of Object.entries(PICTURES)) {
  const w = W * S, height = h * S, mask = new Float32Array(w * height);
  for (const s of shapes)
    for (let y = Math.floor(s.y * S); y < Math.ceil((s.y + s.h) * S) && y < height; y++)
      for (let x = Math.floor(s.x * S); x < Math.ceil((s.x + s.w) * S); x++) {
        let hits = 0;
        for (const a of [0.25, 0.75]) for (const b of [0.25, 0.75]) if (covers(s, (x + a) / S, (y + b) / S)) hits++;
        mask[y * w + x] = Math.max(mask[y * w + x], hits / 4);
      }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "loader-"));
  for (let f = 0; f < FRAMES; f++) {
    const png = new PNG({ width: w, height }), centre = -140 + ((W + 460) * f) / FRAMES;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x, m = mask[i];
        const near = Math.max(0, 1 - Math.abs(x / S + (y / S) * 0.18 - centre) / 110);
        const light = Math.round(near * near * (3 - 2 * near) * (LEVELS - 1)) / (LEVELS - 1);
        for (let c = 0; c < 3; c++) png.data[i * 4 + c] = Math.round(255 + (BASE[c] + (LIGHT[c] - BASE[c]) * light - 255) * m);
        png.data[i * 4 + 3] = 255;
      }
    fs.writeFileSync(path.join(dir, `f${String(f).padStart(2, "0")}.png`), PNG.sync.write(png));
  }
  const out = path.join(dir, "out.gif");
  execFileSync("ffmpeg", ["-y", "-v", "error", "-framerate", String(FPS), "-i", path.join(dir, "f%02d.png"), "-filter_complex", "split[a][b];[a]palettegen=max_colors=16:reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", "-loop", "0", out]);
  const gif = fs.readFileSync(out);
  const folder = path.join(__dirname, "../../src/components/states/loaders");
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, `${name}.ts`), `// Drawn by scripts/brand/loaders.cjs: ${w}x${height}, ${FRAMES} frames.\nexport default "data:image/gif;base64,${gif.toString("base64")}";\n`);
  fs.rmSync(dir, { recursive: true });
  console.log(name, `${w}x${height}`, `${Math.round(gif.length / 1024)} KB`);
}
