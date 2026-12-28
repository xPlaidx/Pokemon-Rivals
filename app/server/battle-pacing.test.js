import test from "node:test";
import assert from "node:assert/strict";
import { holdMs, typeMs, typeStep, scaledMs, TYPE_MS, useFaintHandoff, FAINT_HANDOFF_SAVINGS_MS, FAINT_ANIMATION_MS, FAINT_PAUSE_MS } from "../shared/battle-pacing.js";

const line = "Ann's PIKACHU used QUICK ATTACK!";

test("a normal line stays up long enough to read: typing plus a reading pause", () => {
  const ms = holdMs(line, { textSpeed: "normal", battleSpeed: 1 });
  assert.ok(ms >= 1800, `${ms}ms`);
  assert.ok(ms > typeMs(line, "normal", 1) + 600);
});

test("slower text speeds hold a line longer than faster ones", () => {
  const at = (textSpeed) => holdMs(line, { textSpeed, battleSpeed: 1 });
  assert.ok(at("slow") > at("normal") && at("normal") > at("fast") && at("fast") > at("instant"));
  assert.ok(TYPE_MS.slow > TYPE_MS.normal && TYPE_MS.normal > TYPE_MS.fast);
});

test("battle speed scales typing, reading time and pauses in both directions", () => {
  const at = (battleSpeed) => holdMs(line, { textSpeed: "normal", battleSpeed });
  assert.ok(at(0.5) > at(1) * 1.8, "half speed takes about twice as long");
  assert.ok(at(2) < at(1) * 0.6 && at(3) < at(2));
  assert.equal(scaledMs(900, 0.5), 1800);
  assert.equal(scaledMs(900, 3), 300);
});

test("a line is never replaced before it has finished typing, at any speed", () => {
  for (const textSpeed of ["slow", "normal", "fast"])
    for (const battleSpeed of [0.5, 1, 1.5, 2, 3])
      assert.ok(holdMs(line, { textSpeed, battleSpeed }) > typeMs(line, textSpeed, battleSpeed));
});

test("instant text types nothing but still gives a moment to read", () => {
  assert.equal(typeMs(line, "instant", 1), 0);
  assert.equal(typeStep("instant", 1).chars, Infinity);
  assert.ok(holdMs(line, { textSpeed: "instant", battleSpeed: 1 }) > 600);
});

test("Triples, doubles and 1v1 all take their pauses from the same pacing", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["src/FfaStage.jsx", "src/DoublesStage.jsx"]) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    assert.match(src, /pauseMs\(ms(?:,\s*spectator)?\)/, `${f} scales its pauses by battle speed`);
    assert.match(src, /textHoldMs\(text/, `${f} holds lines for textHoldMs`);
  }
  assert.match(readFileSync(new URL("../src/Arena.jsx", import.meta.url), "utf8"), /textHoldMs\(text/);
  assert.match(readFileSync(new URL("../src/BattleStage.jsx", import.meta.url), "utf8"), /typeStep\(prefs\.textSpeed, prefs\.battleSpeed\)/);
});

test("text speed steps are strictly ordered from slowest to instant", () => {
  const order = ["slowest", "slow", "relaxed", "normal", "quick", "fast", "instant"];
  for (let i = 1; i < order.length; i++) assert.ok(TYPE_MS[order[i - 1]] > TYPE_MS[order[i]], order[i]);
});

test("a queued NPC replacement cuts only the extra faint pause, not the animation or typing", () => {
  const faint = { kind: "faint", actor: "p2", side: "p1" };
  const replacement = { kind: "switch", actor: "p2" };
  const text = "BASTIODON\nfainted!";
  for (const battleSpeed of [1, 1.5, 2, 3]) {
    for (const textSpeed of ["normal", "quick", "fast", "instant"]) {
      const prefs = { battleSpeed, textSpeed };
      assert.equal(useFaintHandoff("trainer", faint, replacement, prefs), true);
      const beat = holdMs(text, prefs, false, true);
      assert.ok(Math.abs(holdMs(text, prefs) - beat - FAINT_HANDOFF_SAVINGS_MS / battleSpeed) < 1e-9);
      assert.ok(beat >= typeMs(text, textSpeed, battleSpeed));
    }
  }
  assert.ok(FAINT_PAUSE_MS - FAINT_HANDOFF_SAVINGS_MS > FAINT_ANIMATION_MS);
  for (const kind of ["friend","simulated-friend","wild","trainer"]) {
    for (const next of [undefined, {kind:"message",actor:"p2"}, {kind:"switch",actor:"p1"}])
      assert.equal(useFaintHandoff(kind,faint,next),false);
  }
  for (const kind of ["friend","simulated-friend","wild"])
    assert.equal(useFaintHandoff(kind,faint,replacement),false);
  for (const textSpeed of ["slowest","slow","relaxed"])
    assert.equal(useFaintHandoff("trainer",faint,replacement,{textSpeed}),false);
  assert.equal(useFaintHandoff("trainer",faint,replacement,{battleSpeed:0.5}),false);
  assert.equal(useFaintHandoff("trainer",faint,replacement,{},true),false);
  assert.equal(useFaintHandoff("trainer",{...faint,side:"p2"},replacement),false);
});
