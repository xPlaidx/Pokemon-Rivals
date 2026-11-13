import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { kantoAreas } from "../shared/expeditions.js";
test("every expedition has a distinct, pinned Emerald scene with verified bytes and source-map crop provenance", () => {
  const d = JSON.parse(readFileSync("public/emerald/expedition-scenes.json"));
  assert.equal(d.commit, "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881");
  assert.equal(d.scenes.length, 77);
  assert.equal(new Set(d.scenes.map((s) => s.sha256)).size, 77);
  for (const a of kantoAreas) {
    const s = d.scenes.find((s) => s.id === a.id);
    assert.ok(s);
    assert.ok(s.crop.width > 0 && s.crop.height > 0);
    assert.equal(
      createHash("sha256")
        .update(readFileSync(`public/${s.path}`))
        .digest("hex"),
      s.sha256,
    );
    assert.ok(
      d.inputs.some((i) => i.path === `data/layouts/${s.sourceMap}/map.bin`),
    );
  }
});
