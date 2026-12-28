import { victoryMusicKind } from "./adaptive-battle-rules.js";
// Cartridge effects that a single battle's arena (Arena.jsx) plays and the Double, Quads and Triples fields (DoublesArena,
// FfaArena) must play too: the thrown Poké Ball, the Pokémon's entrance frames, the gold shiny stars, the white flash of a form
// change, and the battle music. They take the Phaser scene they draw in, so every field shares one copy.
import { useEffect } from "react";
import entryFrames from "./emerald-entry-frames.json";
import platinumEntry from "./platinum-entry.json";
import { spriteId, spriteKey, spriteName, preferredSpriteStyle } from "./sprites";
import { visualItemUrl } from "./visual-assets";
import { addBattleBall } from "./battle-ball";
import { ballArt, ballTextureKey } from "../shared/ball-art.js";
import { avatarSendout, avatarPortrait, ALL_AVATARS, DEFAULT_AVATAR } from "./avatar";
import { battleWon } from "../shared/battle-won.js";
import { setBattleMusic, stopBattleAudio, playBattleEffect, playShinyEntryChime } from "./battle-audio";

// Phaser.Textures.FilterMode.NEAREST (this file is loaded with the battle screens, not with Phaser).
const NEAREST = 1;

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- the thrown ball -----------------------------------------------------------------------------------------------
export function loadBallArt(scene) {
  scene.load.image("poke-ball", visualItemUrl("poke_ball", "items", preferredSpriteStyle()));
}
// Loads the picture of the ball being thrown (once) and resolves with its texture key: each ball is drawn as itself (Timer, Heavy,
// Safari...), and only a picture that fails to load falls back to the Poké Ball.
export function loadThrownBall(scene, id) {
  const key = ballTextureKey(id),
    art = ballArt(id);
  if (scene.textures.exists(key)) return Promise.resolve(key);
  scene.loading = (scene.loading || Promise.resolve()).then(
    () =>
      new Promise((resolve) => {
        if (scene.textures.exists(key)) return resolve();
        scene.load.once("complete", resolve);
        scene.load.once("loaderror", resolve);
        scene.load.image(key, visualItemUrl(art.file, art.dir, preferredSpriteStyle()));
        scene.load.start();
        setTimeout(resolve, 2000);
      }),
  );
  return scene.loading.then(() => (scene.textures.exists(key) ? key : "poke-ball"));
}
// The ball leaves the hand off the screen's edge, rises a little, then drops like a dropped ball on the spot where the Pokémon will
// stand (the cartridge's path: Arena.jsx). `ratio` is the Pokémon's drawn size over a single battle's 192, so the ball scales with the arena, down to a
// minimum visible size. Resolves when the ball has landed (and is gone).
export const FLIGHT_MS = 380;
export function throwBall(scene, { fromX, fromY, toX, toY, ratio = 1 }) {
  playBattleEffect("se_ball_throw");
  const ball = addBattleBall(scene, fromX, fromY, "poke-ball", ratio).setDepth(1000).setAlpha(0);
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

// Scale the actual texture frame to the arena's target size. A Gen IV frame is 80 px, not Emerald's 64 px.
export function growBattleSprite(scene, sprite, size, duration, initialScale) {
  sprite.setDisplaySize(size, size);
  const { scaleX, scaleY } = sprite;
  sprite.setScale(initialScale);
  scene.tweens.add({ targets: sprite, scaleX, scaleY, duration });
}

// ---- entrance frames ------------------------------------------------------------------------------------------------
// Resolve from the exact rendered key (generation, side, gender, form and palette).
// Never borrow an Emerald entry frame to animate a Platinum sprite.
function entryArt(mon, back) {
  const original = spriteKey(spriteName(mon, true), { back, shiny: mon.shiny });
  if (original.startsWith("gen4")) {
    const ref = platinumEntry.frames[original];
    if (!ref) return null;
    const [page, frame, script] = ref;
    return { original, key: "platinum-entry-" + page, frame, script: platinumEntry.scripts[script],
      url: `${import.meta.env.BASE_URL}platinum/entry/${page}.png` };
  }
  const id = spriteId(spriteName(mon)), script = !back && entryFrames[id];
  return script ? { original, key: "entry-" + original, script,
    url: `${import.meta.env.BASE_URL}sprites/pet${mon.shiny ? "-shiny" : ""}/${id}.png` } : null;
}
export const entrySheet = (mon, back = false) => entryArt(mon, back)?.key;
export const entryArtUrl = (mon, back = false) => !reduced() && entryArt(mon, back)?.url;
export function queueEntrySheet(scene, mon, back = false) {
  const art = entryArt(mon, back);
  if (!art || reduced() || scene.textures.exists(art.key)) return;
  if (art.frame != null) scene.load.image(art.key, art.url);
  else scene.load.spritesheet(art.key, art.url, { frameWidth: 64, frameHeight: 64 });
}
export function ensureEntrySheet(scene, mon, back = false) {
  const key = entrySheet(mon, back);
  if (!key || reduced()) return Promise.resolve(null);
  if (scene.textures.exists(key)) return Promise.resolve(key);
  scene.loading = (scene.loading || Promise.resolve()).then(
    () =>
      new Promise((resolve) => {
        if (scene.textures.exists(key)) return resolve();
        const finish = () => resolve();
        scene.load.once("complete", finish);
        scene.load.once("loaderror", finish);
        queueEntrySheet(scene, mon, back);
        scene.load.start();
        setTimeout(finish, 2500);
      }),
  );
  return scene.loading.then(() => (scene.textures.exists(key) ? key : null));
}
export function entryLength(scene, mon, back = false) {
  const art = entryArt(mon, back);
  if (art?.frame == null || !scene.textures.exists(art.key)) return 0;
  const [lead, frames] = art.script;
  // Keep the next move behind the pose reset, even when both timers fall on the same render frame.
  return (lead + frames.reduce((sum, [, hold]) => sum + hold, 0) + 1) * (1000 / 59.826);
}

const entryRuns = new WeakMap();
export function playEntryFrames(scene, mon, sprite, key, back = false) {
  const art = entryArt(mon, back);
  if (reduced() || !art || key !== art.key || !scene.textures.exists(key) || sprite.texture.key !== art.original) return;
  const texture = scene.textures.get(key);
  texture.setFilter(NEAREST);
  const originalFrame = sprite.frame.name;
  const gen4 = art.frame != null;
  const [lead, commands] = gen4 ? art.script : [0, art.script];
  if (!gen4 && commands.some(([frame]) => !texture.has(frame))) return;
  if (gen4 && !texture.has(art.frame))
    texture.add(art.frame, 0, (art.frame % 8) * 80, Math.floor(art.frame / 8) * 80, 80, 80);
  const originX = sprite.originX;
  const run = {};
  entryRuns.set(sprite, run);
  const current = () => sprite.active && entryRuns.get(sprite) === run &&
    (sprite.texture.key === art.original || sprite.texture.key === key);
  const tick = 1000 / (gen4 ? 59.826 : 59.7275);
  let elapsed = lead * tick;
  for (const [frame, ticks, shift = 0] of commands) {
    const show = () => {
      if (!current()) return;
      if (gen4) {
        sprite.setTexture(frame === 1 ? key : art.original, frame === 1 ? art.frame : originalFrame);
        sprite.setOrigin(originX - shift / 80, sprite.originY);
      } else sprite.setTexture(key, frame);
    };
    if (elapsed === 0) show();
    else scene.time.delayedCall(elapsed, show);
    elapsed += ticks * tick;
  }
  scene.time.delayedCall(elapsed, () => {
    if (!current()) return;
    sprite.setTexture(art.original, originalFrame).setOrigin(originX, sprite.originY);
    entryRuns.delete(sprite);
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
  if (canvas && sprite.visible) playShinyEntryChime();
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
  if (battle?.ended) setBattleMusic(battleWon(battle) ? "victory" : null, { victoryKind: victoryMusicKind(battle) });
};

// ---- trainers -------------------------------------------------------------------------------------------------------
// The trainers stand on the field when a Double, Quads or Triples battle opens, slide in from their own edge, wind up and throw
// each ball, and slide away (the single battle's opening: Arena.jsx). A foe's trainer slides back in to throw each later send-out
// too; your own side's only throws at the start.
// `defs` come from the stage: { id, avatar, back, spots: [spot keys] }; the arena adds where each stands:
// { x, y (feet), size, edge (x off the screen on its side) }. `back` is a trainer on your side, drawn from behind.
export const trainerKey = (id) => `trainer-${id}`;
export function loadTrainerArt(scene, defs) {
  for (const d of defs || []) {
    const avatar = ALL_AVATARS.some((a) => a.id === d.avatar) ? d.avatar : DEFAULT_AVATAR;
    if (d.back) scene.load.spritesheet(trainerKey(d.id), avatarSendout(avatar), { frameWidth: 64, frameHeight: 64 });
    // A trainer from the game (Gym Leader, route trainer) has its own picture; anyone else wears the avatar they chose.
    else scene.load.image(trainerKey(d.id), d.pic ? `${import.meta.env.BASE_URL}emerald/trainers/${d.pic}.png` : avatarPortrait(avatar));
  }
}
export class Trainers {
  constructor(scene, defs, width) {
    this.scene = scene;
    this.defs = (defs || []).filter((d) => scene.textures.exists(trainerKey(d.id)));
    this.figures = {};
    this.width = width;
  }
  make(d, x) {
    const f = this.scene.add.sprite(x, d.y, trainerKey(d.id), 0).setOrigin(0.5, 1).setDisplaySize(d.size, d.size).setDepth(900);
    this.figures[d.id] = f;
    return f;
  }
  // The opening: every trainer slides in to where it will stand. Resolves when they are all there.
  stand(slide = 650) {
    if (reduced() || !this.defs.length) return Promise.resolve();
    for (const d of this.defs) {
      d.left = d.spots.length;
      const f = this.make(d, d.edge);
      this.scene.tweens.add({ targets: f, x: d.x, duration: slide, ease: "Cubic.easeOut" });
    }
    return new Promise((resolve) => this.scene.time.delayedCall(slide + 150, resolve));
  }
  // After the opening's send-outs: a trainer with no more Pokémon to throw (a team of one in a double battle) walks off too.
  dismiss() {
    for (const d of this.defs) {
      const f = this.figures[d.id];
      if (!f?.active || f.leaving) continue;
      f.leaving = true;
      this.scene.tweens.add({ targets: f, x: d.edge, duration: 480, ease: "Quad.easeIn", onComplete: () => { f.destroy(); delete this.figures[d.id]; } });
    }
  }
  // Called as a Pokémon at `spot` is about to be sent out: plays the trainer's throw and returns where the ball leaves the hand
  // and how long to wait for it, or null when no trainer throws this one.
  prepare(spot) {
    const d = this.defs.find((x) => x.spots.includes(spot));
    if (!d || reduced()) return null;
    const scene = this.scene;
    let f = this.figures[d.id],
      slide = 0;
    if (!f) {
      // A foe comes back to throw the next one; your own side's trainer is only there for the opening.
      if (d.back) return null;
      f = this.make(d, d.edge);
      d.left = 1;
      slide = 380;
      scene.tweens.add({ targets: f, x: d.x, duration: slide, ease: "Cubic.easeOut" });
    }
    const mine = !!d.back,
      release = mine ? 200 : 220,
      k = d.size / 192;
    if (mine) for (const [frame, at] of [[1, 0], [2, release], [3, release + 150]]) scene.time.delayedCall(slide + at, () => f.active && f.setFrame(frame));
    d.left--;
    // The trainer walks off after the last ball it has to throw.
    if (d.left <= 0) {
      f.leaving = true;
      scene.tweens.add({
        targets: f,
        x: d.edge,
        delay: slide + release,
        duration: 480,
        ease: "Quad.easeIn",
        onComplete: () => {
          f.destroy();
          delete this.figures[d.id];
        },
      });
    }
    return { fromX: d.x + (mine ? 75 : -33) * k, fromY: d.y - (mine ? 105 : 86) * k, wait: slide + release };
  }
}
