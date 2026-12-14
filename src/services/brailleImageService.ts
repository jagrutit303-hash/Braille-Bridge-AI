export interface BrailleImageResult {
  brailleText: string;
  dotCount: number;
  cellCount: number;
  confidence: "low" | "medium" | "high";
  warnings: string[];
  previewUrl: string;
}

type Dot = { x: number; y: number };

function clusterCoordinates(values: number[], tolerance: number): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const value of sorted) {
    const last = groups[groups.length - 1];
    if (last && value - last[last.length - 1] <= tolerance) last.push(value);
    else groups.push([value]);
  }
  return groups.map(group => group.reduce((a, b) => a + b, 0) / group.length);
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
}

function groupByGaps(values: number[], maxGap: number): number[][] {
  const groups: number[][] = [];
  for (const value of values) {
    const last = groups[groups.length - 1];
    if (last && value - last[last.length - 1] <= maxGap) last.push(value);
    else groups.push([value]);
  }
  return groups;
}

/**
 * Experimental local Braille photo reader.
 * It segments raised/dark dot-like blobs, estimates a regular 2x3 cell grid,
 * and emits Unicode Braille. It does not identify the language: select the
 * appropriate UEB/Bharati table in the translator and review the output.
 */
export async function recognizeBrailleImage(file: File): Promise<BrailleImageResult> {
  if (!file.type.startsWith("image/")) throw new Error("Please select an image file.");
  if (file.size > 12 * 1024 * 1024) throw new Error("Image must be 12 MB or smaller.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Image processing is unavailable in this browser.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const image = ctx.getImageData(0, 0, width, height);
  const gray = new Uint8Array(width * height);
  const histogram = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) {
    const p = i * 4;
    const value = Math.round(image.data[p] * .299 + image.data[p + 1] * .587 + image.data[p + 2] * .114);
    gray[i] = value; histogram[value]++;
  }
  let cumulative = 0, threshold = 128;
  const target = Math.floor(gray.length * .28);
  for (let i = 0; i < 256; i++) { cumulative += histogram[i]; if (cumulative >= target) { threshold = i; break; } }
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++) mask[i] = gray[i] < Math.min(220, threshold + 12) ? 1 : 0;

  const visited = new Uint8Array(mask.length);
  const dots: Dot[] = [];
  const queue = new Int32Array(mask.length);
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || visited[start]) continue;
    let head = 0, tail = 0, minX = width, minY = height, maxX = 0, maxY = 0, sx = 0, sy = 0;
    queue[tail++] = start; visited[start] = 1;
    while (head < tail) {
      const index = queue[head++], x = index % width, y = Math.floor(index / width);
      sx += x; sy += y; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      const neighbors = [x > 0 ? index - 1 : -1, x + 1 < width ? index + 1 : -1, y > 0 ? index - width : -1, y + 1 < height ? index + width : -1];
      for (const n of neighbors) if (n >= 0 && mask[n] && !visited[n]) { visited[n] = 1; queue[tail++] = n; }
    }
    const w = maxX - minX + 1, h = maxY - minY + 1;
    if (tail >= 3 && tail <= Math.max(500, width * height * .002) && w >= 2 && h >= 2 && w / h > .45 && w / h < 2.2) dots.push({ x: sx / tail, y: sy / tail });
  }
  if (dots.length < 6) throw new Error("Not enough Braille-like dots were detected. Use a sharper, evenly lit, straight-on image with visible contrast.");
  const xNearest: number[] = [], yNearest: number[] = [];
  for (let i = 0; i < dots.length; i++) {
    let dx = Infinity, dy = Infinity;
    for (let j = 0; j < dots.length; j++) if (i !== j) {
      const ax = Math.abs(dots[i].x - dots[j].x), ay = Math.abs(dots[i].y - dots[j].y);
      if (ay < Math.max(4, (width + height) / 400) && ax > 2) dx = Math.min(dx, ax);
      if (ax < Math.max(4, (width + height) / 400) && ay > 2) dy = Math.min(dy, ay);
    }
    if (Number.isFinite(dx)) xNearest.push(dx);
    if (Number.isFinite(dy)) yNearest.push(dy);
  }
  const pitchX = median(xNearest), pitchY = median(yNearest);
  if (!pitchX || !pitchY) throw new Error("Could not estimate Braille dot spacing. Try a flatter, higher-resolution image.");
  const xs = clusterCoordinates(dots.map(d => d.x), pitchX * .38);
  const ys = clusterCoordinates(dots.map(d => d.y), pitchY * .38);
  const xGroups = groupByGaps(xs, pitchX * 1.65);
  const yGroups = groupByGaps(ys, pitchY * 1.65);
  const brailleRows: string[] = [];
  let recognizedCells = 0;
  for (const rowGroup of yGroups) {
    const triples: number[][] = [];
    for (let i = 0; i < rowGroup.length; i += 3) if (rowGroup.slice(i, i + 3).length === 3) triples.push(rowGroup.slice(i, i + 3));
    if (!triples.length) continue;
    const cellRow: string[] = [];
    for (const colGroup of xGroups) {
      const pairs: number[][] = [];
      for (let i = 0; i < colGroup.length; i += 2) if (colGroup.slice(i, i + 2).length === 2) pairs.push(colGroup.slice(i, i + 2));
      for (const pair of pairs) for (const triple of triples) {
        let bits = 0;
        dots.forEach(dot => {
          const col = Math.abs(dot.x - pair[0]) <= Math.abs(dot.x - pair[1]) ? 0 : 1;
          const row = triple.reduce((best, y, idx) => Math.abs(dot.y - y) < Math.abs(dot.y - triple[best]) ? idx : best, 0);
          if (Math.abs(dot.x - pair[col]) <= pitchX * .45 && Math.abs(dot.y - triple[row]) <= pitchY * .45) {
            bits |= 1 << (col === 0 ? row : row + 3);
          }
        });
        cellRow.push(String.fromCodePoint(0x2800 + bits));
        recognizedCells++;
      }
    }
    if (cellRow.length) brailleRows.push(cellRow.join(""));
  }
  if (!recognizedCells) throw new Error("Dots were found but a consistent Braille cell grid could not be inferred.");
  const brailleText = brailleRows.join("\n");
  const density = dots.length / Math.max(1, recognizedCells);
  const confidence = density >= .8 && density <= 4.5 ? "medium" : "low";
  return {
    brailleText, dotCount: dots.length, cellCount: recognizedCells, confidence,
    warnings: [
      "Experimental geometric recognition: results can be wrong if the photo is tilted, shadowed, curved, or contains non-Braille marks.",
      "This detector does not identify the language or resolve UEB contractions/Bharati context. Select the correct table and review every decoded character.",
      "For best results, use a straight-on, sharply focused image with the Braille page filling the frame."
    ],
    previewUrl: canvas.toDataURL("image/jpeg", .82)
  };
}
