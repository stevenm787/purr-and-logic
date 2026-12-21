import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public/icons');
fs.mkdirSync(outDir, { recursive: true });

// Tourmaline Studios palette — ZERO white/near-whites
const VOID = [0x08, 0x08, 0x08, 0xff];
const GRAPHITE = [0x14, 0x14, 0x14, 0xff];
const PURPLE_DARK = [0x3c, 0x1f, 0x73, 0xff];
const PURPLE = [0x9b, 0x5c, 0xff, 0xff];
const CYAN = [0x00, 0xf5, 0xff, 0xff];
const LIME = [0xaa, 0xff, 0x00, 0xff];

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function writePng(filePath, size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const cx = size / 2;
  const cy = size * 0.54;
  const s = size / 100;

  const setPixel = (x, y, rgba) => {
    const rowStart = y * (1 + size * 4);
    const idx = rowStart + 1 + x * 4;
    raw[idx] = rgba[0];
    raw[idx + 1] = rgba[1];
    raw[idx + 2] = rgba[2];
    raw[idx + 3] = rgba[3];
  };

  const inTriangle = (px, py, ax, ay, bx, by, cxp, cyp) => {
    const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
    const d2 = (px - cxp) * (by - cyp) - (bx - cxp) * (py - cyp);
    const d3 = (px - ax) * (cyp - ay) - (cxp - ax) * (py - ay);
    const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(hasNeg && hasPos);
  };

  for (let y = 0; y < size; y++) {
    raw[y * (1 + size * 4)] = 0;
    for (let x = 0; x < size; x++) {
      const u = x / s; // 0..100
      const v = y / s; // 0..100
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx / s, dy / s);

      let color = VOID;

      // Subtle rounded frame ring
      const rx = Math.max(0, Math.abs(u - 50) - 34);
      const ry = Math.max(0, Math.abs(v - 50) - 34);
      const frameD = Math.hypot(rx, ry);
      if (frameD < 12 && frameD > 10.2) {
        color = PURPLE_DARK;
      } else if (frameD <= 10.2) {
        color = GRAPHITE;
      }

      // Outer cat glow ring
      if (dist < 32 && dist > 27.5) {
        color = PURPLE_DARK;
      }

      // Cat ears (triangles)
      const leftEar = inTriangle(u, v, 24, 52, 27, 20, 44, 38);
      const rightEar = inTriangle(u, v, 76, 52, 73, 20, 56, 38);
      const leftEarInner = inTriangle(u, v, 29, 46, 30, 27, 41, 39);
      const rightEarInner = inTriangle(u, v, 71, 46, 70, 27, 59, 39);

      // Cat head ellipse
      const hx = (u - 50) / 27;
      const hy = (v - 56) / 23;
      const inHead = hx * hx + hy * hy <= 1.0;

      if (leftEar || rightEar || inHead) {
        color = PURPLE;
      }
      if (leftEarInner || rightEarInner) {
        color = PURPLE_DARK;
      }

      // Head inner shading
      const ix = (u - 50) / 23;
      const iy = (v - 57) / 19;
      if (ix * ix + iy * iy <= 1.0) {
        color = [0x22, 0x16, 0x3b, 0xff];
      }

      // Glowing Neon Cyan eyes
      const leDist = Math.hypot((u - 39) / 5.2, (v - 55) / 6.0);
      const reDist = Math.hypot((u - 61) / 5.2, (v - 55) / 6.0);
      if (leDist <= 1 || reDist <= 1) {
        color = CYAN;
      }
      // Vertical slit pupils
      if (
        (Math.abs(u - 39) < 1.5 && Math.abs(v - 55) < 4.1) ||
        (Math.abs(u - 61) < 1.5 && Math.abs(v - 55) < 4.1)
      ) {
        color = VOID;
      }
      // Eye specular dots (cyan-tinted, zero white)
      if (Math.hypot(u - 40.8, v - 52.8) < 1.2 || Math.hypot(u - 62.8, v - 52.8) < 1.2) {
        color = CYAN;
      }

      // Forehead Tourmaline diamond gem (Neon Lime rare pop)
      const gemD = Math.abs(u - 50) * 1.15 + Math.abs(v - 42);
      if (gemD < 4.2) {
        color = LIME;
      }

      // Cute cat nose (diamond cyan)
      const noseD = Math.abs(u - 50) + Math.abs(v - 63) * 1.25;
      if (noseD < 3.0) {
        color = CYAN;
      }

      // Whiskers
      const leftW1 = Math.abs(v - (63 - (34 - u) * 0.14)) < 1.0 && u > 18 && u < 34;
      const leftW2 = Math.abs(v - (67 + (34 - u) * 0.14)) < 1.0 && u > 18 && u < 34;
      const rightW1 = Math.abs(v - (63 - (u - 66) * 0.14)) < 1.0 && u > 66 && u < 82;
      const rightW2 = Math.abs(v - (67 + (u - 66) * 0.14)) < 1.0 && u > 66 && u < 82;
      if (leftW1 || leftW2 || rightW1 || rightW2) {
        color = PURPLE;
      }

      // Subtle lime sparkle star at top right
      const sx = Math.abs(u - 78);
      const sy = Math.abs(v - 20);
      if ((sx < 1.2 && sy < 5.5) || (sy < 1.2 && sx < 5.5) || sx + sy < 2.2) {
        color = LIME;
      }

      setPixel(x, y, color);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(filePath, png);
}

for (const [name, size] of [
  ['apple-touch-icon-167.png', 167],
  ['apple-touch-icon-180.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  writePng(path.join(outDir, name), size);
}
console.log('Generated Tourmaline Studios PNG icons in', outDir);
