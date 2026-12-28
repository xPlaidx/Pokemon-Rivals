import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { mixedVolume } from "../src/audio-mix.js";
import { activeInRedHp, finalOpponentCue, routeAmbienceFor, victoryMusicKind } from "../src/adaptive-battle-rules.js";

test("master volume multiplies each independent bus; older saves preserve their mix", () => {
  const prefs = { maxVolume: 40, musicVolume: 20, cryVolume: 60, effectsVolume: 0, interfaceVolume: 50 };
  for (const type of ["music", "music-layer", "fanfare", "low-hp"]) assert.equal(mixedVolume(prefs, type), .08);
  assert.equal(mixedVolume(prefs, "cry"), .24);
  assert.equal(mixedVolume(prefs, "ambience"), 0);
  assert.equal(mixedVolume(prefs, "effect"), 0);
  assert.equal(mixedVolume(prefs, "interface"), .2);
  assert.equal(mixedVolume({maxVolume: 45}, "music"), .45);
});

test("Gym, Champion, and regional victory selection does not guess at ordinary or friend trainers", () => {
  const trainer = { kind:"trainer", trainer:{id:"pewter-gym"}, opponentBalls:["fainted","ok"] };
  assert.equal(finalOpponentCue(trainer), "gym");
  assert.equal(finalOpponentCue(trainer,[{kind:"faint",target:"p2"}]), null);
  assert.equal(finalOpponentCue({...trainer, opponentBalls:["ok","ok"]}), null);
  assert.equal(finalOpponentCue({...trainer,kind:"friend"}), null);
  assert.equal(finalOpponentCue({...trainer,trainer:{id:"champion-sinnoh"}}), "champion");
  assert.equal(victoryMusicKind({...trainer,trainer:{id:"champion-sinnoh"},ended:true}), "champion");
  assert.equal(victoryMusicKind(trainer), "trainer");
  assert.equal(victoryMusicKind({kind:"wild"}), "wild");
});

test("active red HP ignores fainted Pokémon, ended battles, and a partner's HP", () => {
  assert.equal(activeInRedHp({self:{hp:20,maxhp:100}}), true);
  assert.equal(activeInRedHp({self:{hp:21,maxhp:100}}), false);
  assert.equal(activeInRedHp({self:{hp:0,maxhp:100}}), false);
  assert.equal(activeInRedHp({ended:true,self:{hp:3,maxhp:100}}), false);
  assert.equal(activeInRedHp({selfActive:[{hp:80,maxhp:100},{hp:7,maxhp:100}]}), true);
  assert.equal(activeInRedHp({seats:[{self:true,active:{hp:80,maxhp:100}},{ally:true,active:{hp:2,maxhp:100}}]}), false);
});

test("only an actual rain signal enables rain; water and cave ambience fit the route", () => {
  const place = { tables:[{method:"land"}], kind:"Route" };
  assert.equal(routeAmbienceFor(place,"land"), null);
  assert.equal(routeAmbienceFor(place,"land","heavy-rain"), "rain");
  assert.equal(routeAmbienceFor(place,"super-rod"), "surf");
  assert.equal(routeAmbienceFor({...place,art:"cave"},"land","heavy-rain"), "cave");
  assert.equal(routeAmbienceFor({...place,kind:"City / town"},"super-rod"), null);
});

test("new cues are bundled PCM audio and the Gym stem matches the Champion grid", () => {
  const wav = name => readFileSync(new URL(`../public/emerald/audio/battle/${name}.wav`, import.meta.url));
  for (const cue of [
    "mus_gym_final_pulse","mus_low_hp_pulse",
    "mus_fanfare_champion","mus_fanfare_kanto","mus_fanfare_johto","mus_fanfare_hoenn","mus_fanfare_sinnoh",
    "ambience_rain","ambience_surf","ambience_cave",
  ]) {
    const data = wav(cue);
    assert.equal(data.toString("ascii", 0, 4), "RIFF");
    assert.equal(data.readUInt16LE(20), 1);
    assert.ok(data.length > 72000, cue);
  }
  const stem = wav("mus_gym_final_pulse");
  const duration = (stem.length - 44) / stem.readUInt32LE(28);
  assert.ok(Math.abs(duration - 8*60/198) < 1 / 24000);
});
