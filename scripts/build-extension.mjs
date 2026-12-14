import fs from "fs";
import path from "path";
import zlib from "zlib";
import { fileURLToPath } from "url";
import { build } from "esbuild";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const extDir = path.resolve(projectRoot, "braillebridge-extension");
const servicesDir = path.resolve(extDir, "services");
const assetsDir = path.resolve(extDir, "assets");
const iconsDir = path.resolve(assetsDir, "icons");

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function generateBrailleBridgeIconPng(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const bgR = 49;
  const bgG = 85;
  const bgB = 231; // #3155E7
  const cornerRadius = size * 0.22;

  const cols = [size * 0.36, size * 0.64];
  const rows = [size * 0.26, size * 0.5, size * 0.74];
  const dotRadius = Math.max(1.3, size * 0.088);

  function roundedRectSignedDist(px, py) {
    const half = size / 2;
    const dx = Math.abs(px - half) - (half - cornerRadius);
    const dy = Math.abs(py - half) - (half - cornerRadius);
    const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
    const inside = Math.min(Math.max(dx, dy), 0);
    return outside + inside - cornerRadius;
  }

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const dist = roundedRectSignedDist(px, py);
      const bgAlpha = Math.max(0, Math.min(1, 0.5 - dist));

      let dotMix = 0;
      for (const cx of cols) {
        for (const cy of rows) {
          const dDot = Math.hypot(px - cx, py - cy) - dotRadius;
          const cov = Math.max(0, Math.min(1, 0.5 - dDot));
          if (cov > dotMix) dotMix = cov;
        }
      }

      const r = Math.round(bgR * (1 - dotMix) + 255 * dotMix);
      const g = Math.round(bgG * (1 - dotMix) + 255 * dotMix);
      const b = Math.round(bgB * (1 - dotMix) + 255 * dotMix);
      const a = Math.round(bgAlpha * 255);

      const offset = rowStart + 1 + x * 4;
      raw[offset] = r;
      raw[offset + 1] = g;
      raw[offset + 2] = b;
      raw[offset + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    makePngChunk("IHDR", ihdr),
    makePngChunk("IDAT", compressed),
    makePngChunk("IEND", Buffer.alloc(0)),
  ]);
}

async function run() {
  fs.mkdirSync(servicesDir, { recursive: true });
  fs.mkdirSync(iconsDir, { recursive: true });

  await build({
    entryPoints: [path.resolve(projectRoot, "src/services/brailleService.ts")],
    outfile: path.resolve(servicesDir, "braille.js"),
    bundle: true,
    format: "esm",
    target: ["chrome114"],
    banner: {
      js: "// Generated from src/services/brailleService.ts via `npm run build:extension`",
    },
  });

  for (const size of [16, 32, 48, 128]) {
    fs.writeFileSync(
      path.resolve(iconsDir, `icon${size}.png`),
      generateBrailleBridgeIconPng(size)
    );
  }
  fs.writeFileSync(path.resolve(assetsDir, "logo.png"), generateBrailleBridgeIconPng(128));

  console.log("Built braillebridge-extension bundle and icons in:", extDir);
}

run().catch((err) => {
  console.error("Extension build failed:", err);
  process.exit(1);
});
