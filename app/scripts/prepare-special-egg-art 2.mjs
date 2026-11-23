// Extract and size the four approved generated frames; no creative drawing edits.
// Usage: node scripts/prepare-special-egg-art.mjs <transparent 2x2 sheet>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { PNG } from "pngjs";
const input = process.argv[2];
if (!input) throw Error("Provide the approved 2x2 sprite sheet.");
const bytes = readFileSync(input), source = PNG.sync.read(bytes);
const out = "public/art/special-eggs";
mkdirSync(out, { recursive: true });
const names = ["tall-egg", "tall-egg-crack-1", "tall-egg-crack-2", "tall-egg-crack-3"];
const frames = [];
for (let i = 0; i < 4; i++) {
  const w = source.width / 2, h = source.height / 2;
  const ox = (i % 2) * w, oy = Math.floor(i / 2) * h;
  let left = w, top = h, right = -1, bottom = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (source.data[((oy + y) * source.width + ox + x) * 4 + 3] < 32) continue;
    left = Math.min(left, x); top = Math.min(top, y);
    right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  if (right < left) throw Error(`Empty frame ${i}`);
  const bw = right - left + 1, bh = bottom - top + 1;
  const scale = Math.min(44 / bw, 56 / bh);
  const dw = Math.round(bw * scale), dh = Math.round(bh * scale);
  const frame = new PNG({ width: 48, height: 60 });
  const dx = Math.floor((48 - dw) / 2), dy = 60 - 2 - dh;
  for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
    const sx = ox + left + Math.min(bw - 1, Math.floor((x + 0.5) * bw / dw));
    const sy = oy + top + Math.min(bh - 1, Math.floor((y + 0.5) * bh / dh));
    const si = (sy * source.width + sx) * 4, di = ((dy + y) * 48 + dx + x) * 4;
    source.data.copy(frame.data, di, si, si + 4);
  }
  const encoded = PNG.sync.write(frame), file = `${names[i]}.png`;
  writeFileSync(`${out}/${file}`, encoded);
  frames.push({ file, width: 48, height: 60, sha256: createHash("sha256").update(encoded).digest("hex") });
}
writeFileSync(`${out}/provenance.json`, JSON.stringify({
  origin: "Custom Rivals artwork generated with the built-in image tool, not cartridge/decomp artwork.",
  approved: "November 21, 2026: unique midnight navy, opal cyan/lavender highlights and gold band. User requested removal of the large ivory star; the final sheet has no central star.",
  sourceSha256: createHash("sha256").update(bytes).digest("hex"),
  preparation: "Four quadrants cropped to alpha bounds, centered on matching 48x60 transparent canvases, nearest-neighbor sizing only.",
  frames,
}, null, 2) + "\n");
console.log(JSON.stringify({ out, frames: frames.length }));
