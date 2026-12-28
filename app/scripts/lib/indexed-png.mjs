import { inflateSync } from "node:zlib";

// GBA tiles depend on palette INDEX, even when multiple entries share one RGB
// color. Converting RGBA back to an index silently changes palette banks.
export function readIndexedPNG(bytes) {
  let width, height, depth;
  const colors = [], chunks = [];
  for (let p = 8; p < bytes.length;) {
    const n = bytes.readUInt32BE(p), type = bytes.toString("ascii", p + 4, p + 8);
    const body = bytes.subarray(p + 8, p + 8 + n);
    if (type === "IHDR") {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4); depth = body[8];
      if (body[9] !== 3 || body[12] || ![1, 2, 4, 8].includes(depth)) throw Error("Expected non-interlaced indexed PNG");
    } else if (type === "PLTE") {
      for (let i = 0; i < n; i += 3) colors.push([...body.subarray(i, i + 3)]);
    } else if (type === "IDAT") chunks.push(body);
    p += n + 12;
  }
  if (!width || !height || !colors.length) throw Error("Missing indexed PNG header/palette");
  const raw = inflateSync(Buffer.concat(chunks)), stride = Math.ceil(width * depth / 8);
  if (raw.length !== (stride + 1) * height) throw Error("Unexpected indexed PNG scanline size");
  const rows = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    if (filter > 4) throw Error("Unsupported PNG filter");
    for (let x = 0; x < stride; x++) {
      const left = x ? rows[y * stride + x - 1] : 0;
      const up = y ? rows[(y - 1) * stride + x] : 0;
      const corner = x && y ? rows[(y - 1) * stride + x - 1] : 0;
      let add = 0;
      if (filter === 1) add = left;
      if (filter === 2) add = up;
      if (filter === 3) add = (left + up) >> 1;
      if (filter === 4) {
        const e = left + up - corner, a = Math.abs(e - left), b = Math.abs(e - up), c = Math.abs(e - corner);
        add = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      rows[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + add) & 255;
    }
  }
  const indices = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    indices[y * width + x] = (rows[y * stride + ((x * depth) >> 3)] >> (8 - depth - ((x * depth) & 7))) & ((1 << depth) - 1);
  }
  return { width, height, indices, colors };
}
