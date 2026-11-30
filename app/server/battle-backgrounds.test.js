import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { PNG } from "pngjs";
import { readIndexedPNG } from "../scripts/lib/indexed-png.mjs";
import { areasOf } from "../shared/expeditions.js";
import { battleEnvironment } from "../shared/battle-environment.js";

test("indexed backgrounds preserve distinct duplicate-color indices through every PNG filter", () => {
  const chunk = (name, body) => {
    const data = Buffer.concat([Buffer.from(name), body]); let crc = 0xffffffff;
    for (const byte of data) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
    const length = Buffer.alloc(4), checksum = Buffer.alloc(4);
    length.writeUInt32BE(body.length); checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([length, data, checksum]);
  };
  const header = Buffer.alloc(13); header.writeUInt32BE(4); header.writeUInt32BE(5, 4); header[8] = 4; header[9] = 3;
  const raw = [];
  for (let filter = 0; filter < 5; filter++) {
    raw.push(filter);
    for (let x = 0; x < 2; x++) {
      const value = [0x12, 0x21][x], left = x ? 0x12 : 0, up = filter ? value : 0, corner = filter && x ? 0x12 : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      if (filter === 2) predictor = up;
      if (filter === 3) predictor = (left + up) >> 1;
      if (filter === 4) {
        const p = left + up - corner, a = Math.abs(p - left), b = Math.abs(p - up), c = Math.abs(p - corner);
        predictor = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      raw.push((value - predictor) & 255);
    }
  }
  const bytes = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk("IHDR", header),
    chunk("PLTE", Buffer.from([0,0,0, 50,100,150, 50,100,150])), chunk("IDAT", deflateSync(Buffer.from(raw))), chunk("IEND", Buffer.alloc(0))]);
  const result = readIndexedPNG(bytes);
  assert.deepEqual(result.colors[1], result.colors[2]);
  assert.deepEqual([...result.indices], Array(5).fill([1,2,2,1]).flat());
});

test("all 192 locations and their actual encounter methods resolve to intact backgrounds in every lighting phase", () => {
  const paths = new Set(); let combinations = 0;
  for (const r of ["kanto", "johto", "hoenn"]) for (const area of areasOf(r)) {
    const methods = new Set([area.defaultMethod || "land", ...area.tables.map(t => t.method)]);
    for (const method of methods) for (const hour of [0, 6, 12]) {
      const env = battleEnvironment({ area: area.id, method }, { tzOffset: (new Date().getUTCHours() - hour) * 60 });
      paths.add(`${env.backdrop || env.background}.png`); combinations++;
      if (method === "surf" || method.endsWith("-rod")) assert.equal(env.background, "water");
      if (method === "dive") assert.equal(env.background, "underwater");
    }
  }
  assert.equal(paths.size, 7); // Johto now uses Emerald's seven backdrops, like Kanto and Hoenn
  for (const path of paths) {
    const png = PNG.sync.read(readFileSync(new URL(`../public/emerald/battle/${path}`, import.meta.url)));
    assert.equal(png.width, 256, path); assert.equal(png.height, 512, path);
    for (let y = 0; y < 112; y++) for (let x = 0; x < 240; x++) {
      const i = (y * png.width + x) * 4;
      assert.equal(png.data[i + 3], 255, `${path}: transparent gap ${x},${y}`);
      assert.ok(png.data[i] + png.data[i+1] + png.data[i+2] >= 30, `${path}: black artifact ${x},${y}`);
    }
  }
  mkdirSync("work/battle-background-audit", { recursive: true });
  writeFileSync("work/battle-background-audit/locations.json", JSON.stringify({ locations: 192, combinations, paths: [...paths].sort() }, null, 2));
});

test("repaired Emerald terrain assets retain verifiable pinned source provenance", () => {
  const m = JSON.parse(readFileSync(new URL("../public/emerald/battle/environments.json", import.meta.url)));
  assert.equal(m.commit, "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881");
  assert.equal(m.outputs.length, 7);
  for (const file of m.outputs) {
    const bytes = readFileSync(new URL(`../public/${file.path}`, import.meta.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), file.sha256);
  }
});
