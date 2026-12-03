// Cartridge effects that a single battle's arena (Arena.jsx) plays and the Double, Quads and Triples fields (DoublesArena,
// FfaArena) must play too: the thrown Poké Ball, the Pokémon's entrance frames, the gold shiny stars, the white flash of a form
// change, and the battle music. They take the Phaser scene they draw in, so every field shares one copy.
import { useEffect } from "react";
import entryFrames from "./emerald-entry-frames.json";
import { spriteId, spriteKey, spriteName, preferredSpriteStyle } from "./sprites";
import { visualItemUrl } from "./visual-assets";
import { battleWon } from "../shared/battle-won.js";
import { setBattleMusic, stopBattleAudio, playBattleEffect } from "./battle-audio";

// Phaser.Textures.FilterMode.NEAREST (this file is loaded with the battle screens, not with Phaser).
const NEAREST = 1;

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- the thrown ball -----------------------------------------------------------------------------------------------
export function loadBallArt(scene) {
  scene.load.image("poke-ball", visualItemUrl("poke_ball", "items", preferredSpriteStyle()));
}
// The ball leaves the hand off the screen's edge, rises a little, then drops like a dropped ball on the spot where the Pokémon will
// stand (the cartridge's path: Arena.jsx). `ratio` is the Pokémon's drawn size over a single battle's 192, so a smaller Pokémon gets
// a smaller throw. Resolves when the ball has landed (and is gone).
export const FLIGHT_MS = 380;
export function throwBall(scene, { fromX, fromY, toX, toY, ratio = 1 }) {
  playBattleEffect("se_ball_throw");
  const ball = scene.add.image(fromX, fromY, "poke-ball").setDisplaySize(36 * ratio, 36 * ratio).setDepth(1000).setAlpha(0);
  const kick = -(toY - fromY) * 1.1;
  return new Promise((resolve) => {
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: FLIGHT_MS,
      onStart: () => ball.setAlpha(1),
      onUpdate: (t) => {
        const f = t.getValue();
        // Constant gravity with a small upward push: peaks early, then speeds up.
        ball.setPosition(fromX + (toX - fromX) * f, fromY + (toY - fromY - kick) * f * f + kick * f);
        ball.setAngle(f * 270);
      },
      onComplete: () => {
        ball.destroy();
        resolve();
      },
    });
  });
}

// ---- entrance frames ------------------------------------------------------------------------------------------------
// Emerald animates a foe's front picture as it comes out of its ball (the frames and holds are the cartridge's own).
export const entrySheet = (mon) => "entry-" + spriteKey(spriteName(mon, true), { shiny: mon.shiny });
// Loads the entrance sheet of one Pokémon (once); resolves with its key, or null when it has none or it did not load. Uses the
// scene's `loading` chain so the loader is never asked twice at once.
export function ensureEntrySheet(scene, mon) {
  const id = spriteId(spriteName(mon));
  if (!entryFrames[id]) return Promise.resolve(null);
  const key = entrySheet(mon);
  if (scene.textures.exists(key)) return Promise.resolve(key);
  scene.loading = (scene.loading || Promise.resolve()).then(
    () =>
      new Promise((resolve) => {
        if (scene.textures.exists(key)) return resolve();
        const finish = () => resolve();
        scene.load.once("complete", finish);
        scene.load.once("loaderror", finish);
        scene.load.spritesheet(key, `${import.meta.env.BASE_URL}sprites/pet${mon.shiny ? "-shiny" : ""}/${id}.png`, { frameWidth: 64, frameHeight: 64 });
        scene.load.start();
        setTimeout(finish, 2500);
      }),
  );
  return scene.loading.then(() => (scene.textures.exists(key) ? key : null));
}
export function playEntryFrames(scene, mon, sprite, key) {
  const commands = entryFrames[spriteId(spriteName(mon))];
  if (reduced() || !commands || !key || !scene.textures.exists(key)) return;
  const texture = scene.textures.get(key);
  if (commands.some(([frame]) => !texture.has(frame))) return;
  texture.setFilter(NEAREST);
  const original = sprite.texture.key;
  let elapsed = 0;
  for (const [frame, ticks] of commands) {
    const show = () => sprite.active && sprite.setTexture(key, frame);
    if (elapsed === 0) show();
    else scene.time.delayedCall(elapsed, show);
    elapsed += ticks * (1000 / 59.7275);
  }
  scene.time.delayedCall(elapsed, () => {
    if (sprite.active) sprite.setTexture(original, "gen3-frame");
  });
}

// ---- shiny stars ----------------------------------------------------------------------------------------------------
// The two star frames of the gold_stars picture (Emerald's own); call once when the scene is created.
export function prepareStars(scene) {
  const stars = scene.textures.get("fx-gold_stars");
  if (!stars || stars.has(0)) return;
  stars.add(0, 0, 0, 0, 16, 16);
  stars.add(1, 0, 0, 16, 8, 8);
}
function effect(scene, name, x, y, scale, { life = 400, frames } = {}) {
  const key = `fx-${name}`;
  if (!scene.textures.exists(key)) return null;
  const fx = scene.add.sprite(x, y, key, frames?.[0]?.[0] || 0).setScale(scale).setDepth(1000);
  fx.texture.setFilter(NEAREST);
  const sequence = frames || [[0, 67]];
  let elapsed = 0;
  for (const [frame, hold] of sequence) {
    if (elapsed < life) scene.time.delayedCall(elapsed, () => fx.active && fx.setFrame(frame));
    elapsed += hold;
  }
  scene.time.delayedCall(life, () => fx.destroy());
  return fx;
}
// Emerald's gold stars as one twinkling burst scattered over the Pokémon (Arena.shinyStars). `sprite` stands with its feet at its
// bottom edge; `size` is how big it is drawn (192 in a single battle, which the offsets are measured for).
export function shinyStars(scene, canvas, sprite, size = 192) {
  if (!sprite?.active) return;
  if (canvas) {
    canvas.dataset.shinySparkle = "true";
    canvas.dataset.shinySparkles = String(Number(canvas.dataset.shinySparkles || 0) + 1);
  }
  const k = size / 192;
  if (reduced()) {
    effect(scene, "gold_stars", sprite.x + 45 * k, sprite.y - 100 * k, 2, { life: 250, frames: [[0, 250]] });
    return;
  }
  const spots = [
    [-58, -118, 3],
    [56, -132, 2],
    [-88, -62, 2],
    [84, -52, 3],
    [-30, -30, 2],
    [34, -148, 2],
    [8, -92, 3],
    [-70, -150, 2],
  ];
  const order = [3, 0, 6, 2, 5, 1, 7, 4];
  order.forEach((i, n) => {
    const [dx, dy, scale] = spots[i];
    scene.time.delayedCall(n * 45, () => {
      if (!sprite.active) return;
      const fx = effect(scene, "gold_stars", sprite.x + dx * k, sprite.y + dy * k, 0.4, { life: 520, frames: [[scale === 3 ? 0 : 1, 520]] });
      if (!fx) return;
      fx.setAngle(-14 + Math.random() * 28);
      scene.tweens.add({ targets: fx, scale: scale * (scale === 3 ? 1 : 1.4), duration: 170, ease: "Back.easeOut" });
      scene.tweens.add({ targets: fx, y: fx.y - 14, alpha: 0, delay: 200, duration: 320 });
    });
  });
}

// ---- form change ----------------------------------------------------------------------------------------------------
// Castform "transformed!": the Pokémon flashes white.
export function formFlash(scene, sprite) {
  if (!sprite?.active || reduced()) return;
  sprite.setTintFill(0xffffff);
  scene.time.delayedCall(180, () => sprite.active && sprite.clearTint());
}

// ---- music ----------------------------------------------------------------------------------------------------------
// A friend battle plays the trainer-battle theme while it is on and the victory theme when you win (nothing when you lose), and
// stops when its screen goes away: the same as a single battle (Arena.jsx).
export function useBattleMusic(battle) {
  useEffect(() => {
    if (!battle?.ended) setBattleMusic("trainer");
  }, [battle?.ended]);
  useEffect(() => () => stopBattleAudio(), []);
}
export const endMusic = (battle) => {
  if (battle?.ended) setBattleMusic(battleWon(battle) ? "victory" : null);
};
