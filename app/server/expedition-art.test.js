import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { kantoAreas } from "../shared/expeditions.js";
test("every expedition has a distinct scene rendered from a real, pinned FireRed map with verified bytes and crop provenance", () => {
  const d = JSON.parse(readFileSync("public/emerald/expedition-scenes.json"));
  assert.equal(d.game, "firered");
  assert.equal(d.commit, "ce6406d8c2eaf46d543c8a2606de0c3cb1951982");
  assert.equal(d.regionIconsSource.game, "emerald");
  assert.equal(d.scenes.length, 78);
  assert.equal(new Set(d.scenes.map((s) => s.sha256)).size, 78);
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
      d.inputs.some((i) => i.path === `data/maps/${s.sourceMap}/map.json`),
    );
  }
});
test("every Gym scene is framed on its real leader and draws the leader sprite", () => {
  const d = JSON.parse(readFileSync("public/emerald/expedition-scenes.json"));
  const leaders = {
    "pewter-gym": "Brock", "cerulean-gym": "Misty", "vermilion-gym": "LtSurge", "celadon-gym": "Erika",
    "fuchsia-gym": "Koga", "saffron-gym": "Sabrina", "cinnabar-gym": "Blaine", "viridian-gym": "Giovanni",
  };
  for (const [id, leader] of Object.entries(leaders)) {
    const s = d.scenes.find((s) => s.id === id);
    assert.ok(s.leader.script.endsWith(`_EventScript_${leader}`), id);
    assert.ok(s.sourceMap.includes("Gym"), id);
    assert.ok(s.leader.sprite[0].startsWith("graphics/object_events/pics/people/"), id);
  }
});
