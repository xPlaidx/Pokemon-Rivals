import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CHAMPION_BEAT,
  CHAMPION_STEM,
  CHAMPION_STEM_BEATS,
  championStemStart,
  isChampionFinalPokemon,
} from "../src/champion-music-cue.js";

test("only a live League Champion's final opponent Pokémon triggers the cue", () => {
  const champion = { kind: "trainer", opponentBalls: ["fainted", "ok"], trainer: { id: "champion-sinnoh" } };
  for (const id of ["champion", "champion-johto", "champion-hoenn", "champion-sinnoh"]) {
    assert.equal(isChampionFinalPokemon({ ...champion, trainer: { id } }), true);
  }
  for (const kind of ["tower", "wild", "friend"]) assert.equal(isChampionFinalPokemon({ ...champion, kind }), false);
  assert.equal(isChampionFinalPokemon({ ...champion, trainer: { id: "elite-lorelei" } }), false);
  assert.equal(isChampionFinalPokemon({ ...champion, opponentBalls: ["ok", "ok"] }), false);
  assert.equal(isChampionFinalPokemon({ ...champion, opponentBalls: ["fainted", "fainted"] }), false);
  assert.equal(isChampionFinalPokemon({ ...champion, ended: true }), false);
  assert.equal(isChampionFinalPokemon({ ...champion, opponentBalls: undefined }), false);

  // If an earlier switch and a faint share a packet, the earlier switch was
  // not the final send-out. The player's own faint never affects the cue.
  assert.equal(isChampionFinalPokemon(champion, [{kind: "faint", target: "p2"}]), false);
  assert.equal(isChampionFinalPokemon(champion, [{kind: "faint", target: "p1"}]), true);
});

test("the overlay starts on the trainer beat grid and loops in phase", () => {
  const track = JSON.parse(readFileSync(new URL("../public/emerald/audio/battle/manifest.json", import.meta.url), "utf8"))
    .assets.find(asset => asset.song === "mus_vs_trainer");
  const stem = readFileSync(new URL(`../public/emerald/audio/${CHAMPION_STEM}`, import.meta.url));
  assert.equal(stem.subarray(0, 4).toString(), "RIFF");
  assert.equal(stem.readUInt16LE(22), 2);
  const sampleRate = stem.readUInt32LE(24);
  const duration = stem.readUInt32LE(40) / stem.readUInt16LE(32) / sampleRate;
  assert.ok(Math.abs(duration - CHAMPION_STEM_BEATS * CHAMPION_BEAT) <= 1 / sampleRate);
  const introBeats = track.loopStart / CHAMPION_BEAT;
  const loopBeats = (track.loopEnd - track.loopStart) / CHAMPION_BEAT;
  const near = (actual, expected, tolerance = 0.00001) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ~= ${expected}`);
  near(introBeats, 40, 0.001);
  near(loopBeats, 256, 0.001);
  assert.equal(Math.round(loopBeats) % CHAMPION_STEM_BEATS, 0);
  for (const t of [0, 11.137, track.loopStart, track.loopEnd - 0.02]) {
    const { delay, offset } = championStemStart(t);
    assert.ok(delay >= 0.05 - 1e-8 && delay < CHAMPION_BEAT + 0.05);
    assert.ok(offset >= 0 && offset < duration);
    const beat = Math.round((t + delay) / CHAMPION_BEAT);
    near(t + delay, beat * CHAMPION_BEAT);
    near(offset, beat % CHAMPION_STEM_BEATS * CHAMPION_BEAT);
  }
});
