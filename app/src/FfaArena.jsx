// The battlefield for a three-way battle: the two opponents side by side across the top, each on a platform of its own, and your
// Pokémon at the bottom, drawn on the battle's own backdrop and animated with the same cartridge move animations as a single
// battle. Like the doubles field it is a puppet: FfaStage plays the battle's events one by one and tells it what to show (send
// out, move, hit, faint); every call returns a promise that settles when the animation is done.
// Spots are "foe0" (top left), "foe1" (top right) and "mine" (bottom).
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import Phaser from "phaser";
import { installBattleCanvasRecovery } from "./battle-canvas-recovery.js";
import { spriteId, spriteKey, spriteUrl, battleFrame, spriteName } from "./sprites";
import { playCry, playMoveEffect, playBattleEffect } from "./battle-audio";
import { EFFECT_SIZES as effects, moveAnimation } from "./move-animation";
import { MOVE_BACKGROUNDS, playMoveAnimation } from "./move-animation-player";
import { gamePreferences } from "./game-preferences";
import { playbackPreferences } from "./battle-playback-preferences.js";
import { standOffset } from "./sprite-stand";
import { trace } from "./battle-trace";
import { loadDollArt, showDoll, hideDoll, dropDoll, flashDoll, breakDoll, isDoll, dollOriginY } from "./substitute-doll";
import { buildBackdrop } from "./ffa-backdrop";
import { growBattleSprite, loadBallArt, throwBall, ensureEntrySheet, playEntryFrames, entryLength, prepareStars, shinyStars, formFlash, loadTrainerArt, Trainers } from "./battle-fx";

// The field is 720 x 540. Each spot has the centre of its platform and how big its Pokémon is drawn: the two opponents match, and
// yours is larger because it is closer, and sits low with its platform half out of frame, as in a single battle. A Pokémon's feet stand a little in front of the middle of its platform.
export const FIELD = { width: 720, height: 540 };
export const SPOTS = {
  foe0: { x: 180, y: 292, size: 160, platform: 2.5 },
  foe1: { x: 540, y: 292, size: 160, platform: 2.5 },
  mine: { x: 190, y: 530, size: 192, platform: 3 },
};
export const SPOT_NAMES = Object.keys(SPOTS);
const FOOT = 10;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const FfaArena = forwardRef(function FfaArena({ battle, trainers = [], intro = false }, apiRef) {
  const ref = useRef();
  const gameRef = useRef();
  const scene = useRef(null);
  const ready = useRef(null);
  if (!ready.current) {
    let resolve;
    ready.current = { promise: new Promise((r) => (resolve = r)), resolve };
  }
  // Every call waits for the scene to exist, and never hangs the battle for long if a picture or animation fails.
  const call = (name, ...args) =>
    Promise.race([ready.current.promise.then(() => scene.current?.[name](...args)), wait(5000)])
      .catch(() => {})
      .then(() => scene.current?.mark());
  useImperativeHandle(apiRef, () => ({
    sendOut: (spot, mon) => call("sendOut", spot, mon),
    faint: (spot) => call("faint", spot),
    hit: (spot) => call("hit", spot),
    move: (info) => call("move", info),
    doll: (spot, phase) => call("doll", spot, phase),
    transform: (spot) => call("transform", spot),
    sync: (state) => call("sync", state),
  }));

  useEffect(() => {
    class Field extends Phaser.Scene {
      preload() {
        const registry = this.game.registry.get("battle");
        const base = import.meta.env.BASE_URL;
        loadDollArt(this);
        loadBallArt(this);
        loadTrainerArt(this, trainers);
        this.load.image("emerald-field", `${base}emerald/battle/${registry?.environment?.backdrop || registry?.environment?.background || "tall-grass"}.png`);
        for (const [name, size] of Object.entries(effects))
          if (name === "gold_stars") this.load.image("fx-gold_stars", `${base}emerald/battle/effects/gold_stars.png`);
          else this.load.spritesheet(`fx-${name}`, `${base}emerald/battle/effects/${name}.png`, { frameWidth: size, frameHeight: size });
        this.load.atlas("mv", `${base}emerald/battle/anims/atlas.png`, `${base}emerald/battle/anims/atlas.json`);
        for (const key of MOVE_BACKGROUNDS) this.load.image(`mvbg-${key}`, `${base}emerald/battle/anims/bg/${key}.png`);
      }
      create() {
        this.fighters = {};
        this.hidden = {}; // users out of sight between the two turns of Fly, Dig, Dive
        this.species = {};
        this.subs = {}; // whose SUBSTITUTE doll is up, by spot
        this.loading = Promise.resolve();
        prepareStars(this);
        const applySpeed = () => {
          const speed = playbackPreferences(gamePreferences(), true).battleSpeed;
          ref.current?.setAttribute("data-playback-speed", String(speed));
          this.battleSpeed = speed;
          this.time.timeScale = speed;
          this.tweens.timeScale = speed;
        };
        applySpeed();
        window.addEventListener("rivals:preferences", applySpeed);
        this.events.once("shutdown", () => window.removeEventListener("rivals:preferences", applySpeed));
        const registry = this.game.registry.get("battle");
        // The battle's own backdrop with its one baked-in platform taken out, and a platform of that same art under each spot.
        const art = buildBackdrop(this.textures.get("emerald-field").getSourceImage(), /^(sinnoh|johto)\//.test(String(registry?.environment?.backdrop || "")));
        for (const key of ["ffa-backdrop", "ffa-platform"]) if (this.textures.exists(key)) this.textures.remove(key);
        this.textures.addCanvas("ffa-backdrop", art.backdrop).setFilter(Phaser.Textures.FilterMode.NEAREST);
        this.textures.addCanvas("ffa-platform", art.platform).setFilter(Phaser.Textures.FilterMode.NEAREST);
        this.add.image(0, 0, "ffa-backdrop").setOrigin(0, 0).setDisplaySize(FIELD.width, FIELD.height).setDepth(-2);
        for (const [name, s] of Object.entries(SPOTS)) {
          this.add.image(s.x, s.y, "ffa-platform").setScale(s.platform).setDepth(-1).setName(`platform-${name}`);
        }
        // The trainers stand where their Pokémon will, slide in at the opening and throw each ball.
        this.trainers = new Trainers(
          this,
          trainers.map((d) => {
            const s = SPOTS[d.spots[0]];
            return { ...d, x: s.x, y: s.y + FOOT, size: s.size, edge: s.x < FIELD.width / 2 ? -150 : FIELD.width + 150 };
          }),
        );
        this.introDone = intro ? this.trainers.stand() : Promise.resolve();
        scene.current = this;
        ready.current.resolve();
        const target = ref.current;
        this.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
          if (target?.isConnected && ref.current === target) target.dataset.ready = "true";
        });
        ref.current.dataset.platforms = SPOT_NAMES.join(" ");
      }
      // Loads one Pokémon's picture (once), one at a time so the loader is never asked twice.
      ensure(mon, back) {
        const key = spriteKey(spriteName(mon, true), { back, shiny: mon.shiny });
        const done = () => {
          if (!this.textures.exists(key)) return key;
          const texture = this.textures.get(key);
          if (!texture.has("gen3-frame")) texture.add("gen3-frame", 0, ...battleFrame(key));
          texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
          return key;
        };
        if (this.textures.exists(key)) return Promise.resolve(done());
        this.loading = this.loading.then(
          () =>
            new Promise((resolve) => {
              if (this.textures.exists(key)) return resolve();
              const finish = () => resolve();
              this.load.once("complete", finish);
              this.load.once("loaderror", finish);
              this.load.image(key, spriteUrl(spriteName(mon, true), { back, shiny: mon.shiny }));
              this.load.start();
              setTimeout(finish, 2500);
            }),
        );
        return this.loading.then(done);
      }
      place(spot, mon, key) {
        this.fighters[spot]?.destroy();
        delete this.fighters[spot];
        this.subs[spot] = false;
        if (!this.textures.exists(key)) return null;
        const s = SPOTS[spot],
          back = spot === "mine",
          y = s.y + FOOT,
          id = spriteId(spriteName(mon)),
          offset = standOffset(key, id, back);
        const image = this.add
          .image(s.x, y + (offset || 0) * (s.size / 64), key, "gen3-frame")
          .setOrigin(0.5, 1)
          .setDisplaySize(s.size, s.size)
          .setDepth(y);
        image.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
        image.homeX = image.x;
        image.homeY = image.y;
        // Moves aim at the middle of the body, not at an image 192 tall.
        image.aimY = s.size / 2;
        this.fighters[spot] = image;
        this.species[spot] = spriteName(mon);
        this.hidden[spot] = false;
        return image;
      }
      async sendOut(spot, mon) {
        const size = SPOTS[spot].size;
        const key = await this.ensure(mon, spot === "mine");
        await this.introDone;
        // A foe's front picture has Emerald's entrance frames; load them before the ball lands.
        const back = spot === "mine";
        const sheet = await ensureEntrySheet(this, mon, back);
        const previous = this.fighters[spot];
        let recall = 0;
        if (previous?.visible && previous.alpha > 0 && !reduced()) {
          // A chosen switch recalls the one on the field: it shrinks away pink before the new one appears.
          const dollWas = isDoll(previous);
          const old = (dollWas ? this.add.image(previous.x, previous.y, previous.texture.key) : this.add.image(previous.x, previous.y, previous.texture.key, "gen3-frame")).setOrigin(0.5, dollWas ? dollOriginY(previous.doll?.back ?? spot === "mine") : 1).setDisplaySize(size, size).setTint(0xf298b7).setDepth(previous.depth);
          this.tweens.add({ targets: old, scaleX: 0.1, scaleY: 0.1, alpha: 0, duration: 200, onComplete: () => old.destroy() });
          previous.setVisible(false);
          recall = 220;
        }
        // The trainer's ball flies in from the side of the field nearest its spot and drops where the Pokémon will stand.
        if (!reduced()) {
          if (recall) await this.pause(recall);
          const mine = spot === "mine",
            ratio = size / 192,
            { x, y } = SPOTS[spot],
            feet = y + FOOT,
            hand = this.trainers.prepare(spot);
          if (hand) await this.pause(hand.wait);
          await throwBall(this, { fromX: hand ? hand.fromX : x < FIELD.width / 2 ? -30 : FIELD.width + 30, fromY: hand ? hand.fromY : feet - (mine ? 105 : 86) * ratio, toX: x + (x < FIELD.width / 2 ? 24 : -10) * ratio, toY: feet - 26 * ratio, ratio });
        }
        const image = this.place(spot, mon, key);
        if (!image) return;
        playBattleEffect("se_ball_open");
        playCry(mon.species);
        if (!reduced()) {
          image.setTint(0xf7b6d6);
          growBattleSprite(this, image, size, 240, 0.15);
          this.time.delayedCall(260, () => image.active && image.clearTint());
        }
        if (sheet) playEntryFrames(this, mon, image, sheet, back);
        // Shiny Pokémon sparkle as they appear.
        if (mon.shiny) this.time.delayedCall(reduced() ? 0 : 260, () => shinyStars(this, ref.current, image, size));
        await this.pause(reduced() ? 80 : Math.max(mon.shiny ? 1100 : 560, entryLength(this, mon, back)));
      }
      // Castform: the Pokémon flashes white while "transformed!" is said.
      transform(spot) {
        formFlash(this, this.fighters[spot]);
        return this.pause(reduced() ? 180 : 650);
      }
      faint(spot) {
        const image = this.fighters[spot];
        if (!image?.active) return Promise.resolve();
        if (isDoll(image)) hideDoll(this, image);
        this.subs[spot] = false;
        playBattleEffect("se_faint");
        playCry(this.species[spot] || "");
        if (reduced()) image.setVisible(false);
        else this.tweens.add({ targets: image, y: image.y + 96, alpha: 0, duration: 420, onComplete: () => image.setVisible(false) });
        return this.pause(reduced() ? 60 : 480);
      }
      // A quick flicker for secondary spread targets and residual damage (poison, weather and so on).
      hit(spot) {
        const image = this.fighters[spot];
        if (!image?.active || reduced()) return Promise.resolve();
        this.tweens.add({ targets: image, alpha: 0.25, duration: 70, yoyo: true, repeat: 3 });
        return this.pause(420);
      }
      pause(ms) {
        return new Promise((resolve) => this.time.delayedCall(ms, resolve));
      }
      // One attack from `spot` at `tSpot`; the stage handles secondary spread reactions separately.
      move({ spot, tSpot, move, preparing, damage, miss, dollDrop }) {
        const a = this.fighters[spot],
          target = this.fighters[tSpot] || a;
        if (!a?.active) return Promise.resolve();
        this.moveCount = (this.moveCount || 0) + 1;
        trace("anim", { move, damage, miss, preparing: !!preparing });
        const entry = moveAnimation(move, damage);
        const wasHidden = !!this.hidden[spot],
          prepare = !!entry.prepare && (preparing ?? (!damage && !miss)),
          vanish = prepare && !!entry.vanish;
        this.hidden[spot] = vanish;
        playMoveEffect(move, miss);
        // SUBSTITUTE: the Pokémon is replaced by the doll, which drops in and bounces on the ground line of its spot.
        if (dollDrop && !miss) {
          this.subs[spot] = true;
          const dropped = dropDoll(this, a, { back: spot === "mine", size: SPOTS[spot].size, baseY: SPOTS[spot].y + FOOT, reduced: reduced() });
          return this.pause(dropped.duration);
        }
        // The way the attack travels: from the user's feet-to-body toward the target, so a foe at the top lunges down at you and you
        // lunge up at a foe, instead of everything sliding sideways.
        const dx = target.x - a.x,
          dy = target.y - a.y,
          len = Math.hypot(dx, dy),
          aim = len > 40 ? { x: dx / len, y: dy / len } : null;
        const homes = new Map([[a, { x: a.x, y: a.y }], [target, { x: target.x, y: target.y }]]);
        let plan;
        if (reduced()) {
          a.setAlpha(vanish ? 0 : 1);
          plan = { impact: 120, duration: 450 };
        } else {
          if (this.textures.exists("mv")) this.textures.get("mv").setFilter(Phaser.Textures.FilterMode.NEAREST);
          plan = playMoveAnimation(this, entry, {
            attacker: a,
            target,
            // The animation leans toward the right for the "self" side: you toward the foes, a foe toward whoever is on its right.
            self: spot === "mine" || target.x > a.x + 20,
            aim,
            hurt: !!damage && !miss,
            miss,
            prepare,
            vanish,
            reveal: wasHidden && !vanish,
            ghost: /^(gastly|haunter|gengar)$/i.test(this.species[spot] || ""),
          });
        }
        return new Promise((resolve) =>
          this.time.delayedCall(plan.duration, () => {
            for (const [sprite, home] of homes) {
              if (!sprite.active) continue;
              if (sprite !== a) this.tweens.killTweensOf(sprite);
              sprite.setPosition(home.x, home.y);
            }
            resolve();
          }),
        );
      }
      // Which spots have a SUBSTITUTE doll on the field right now, and which Pokémon stand where (for tests and the accessibility tree).
      mark() {
        if (!ref.current) return;
        ref.current.dataset.dolls = Object.keys(this.fighters)
          .filter((k) => isDoll(this.fighters[k]))
          .join(" ");
        ref.current.dataset.fighters = Object.keys(this.fighters)
          .filter((k) => this.fighters[k]?.active && this.fighters[k].visible)
          .map((k) => `${k}:${this.species[k]}`)
          .join(" ");
        ref.current.dataset.moves = String(this.moveCount || 0);
      }
      doll(spot, phase) {
        const image = this.fighters[spot];
        if (!image?.active) return Promise.resolve();
        const at = { back: spot === "mine", size: SPOTS[spot].size, baseY: SPOTS[spot].y + FOOT };
        if (phase === "start") {
          if (!isDoll(image)) showDoll(this, image, at);
          this.subs[spot] = true;
          return this.pause(reduced() ? 60 : 120);
        }
        if (phase === "hit") return this.pause(flashDoll(this, image, { reduced: reduced() }));
        this.subs[spot] = false;
        return this.pause(breakDoll(this, image, { reduced: reduced() }));
      }
      // Puts any Pokémon the battle says is on the field but is not drawn yet, without an entrance (a resumed battle).
      async sync(state) {
        this.trainers?.dismiss();
        for (const spot of SPOT_NAMES) {
          const mon = state?.[spot];
          if (!mon || mon.fainted || mon.hp <= 0) continue;
          const at = { back: spot === "mine", size: SPOTS[spot].size, baseY: SPOTS[spot].y + FOOT };
          if (this.fighters[spot]?.active && this.species[spot] === spriteName(mon)) {
            const image = this.fighters[spot];
            if (!!mon.sub && !isDoll(image)) showDoll(this, image, at);
            else if (!mon.sub && isDoll(image)) hideDoll(this, image);
            this.subs[spot] = !!mon.sub;
            if (mon.hiddenWhileCharging !== undefined) {
              this.hidden[spot] = mon.hiddenWhileCharging;
              image.setAlpha(mon.hiddenWhileCharging ? 0 : 1);
            }
            continue;
          }
          const key = await this.ensure(mon, spot === "mine");
          const image = this.place(spot, mon, key);
          if (image && mon.hiddenWhileCharging !== undefined) {
            this.hidden[spot] = mon.hiddenWhileCharging;
            image.setAlpha(mon.hiddenWhileCharging ? 0 : 1);
          }
          if (image && mon.sub) {
            showDoll(this, image, at);
            this.subs[spot] = true;
          }
        }
      }
    }
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: ref.current,
      width: FIELD.width,
      height: FIELD.height,
      scene: Field,
      transparent: true,
      pixelArt: true,
      // Follow the display's own frame times (ProMotion runs 60-120 Hz and varies): the default smoothing averages the
      // last frames, so motion drifts against the screen and judders. Move clocks are time-based, so any rate stays on speed.
      fps: { smoothStep: false, target: 120 },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      audio: { noAudio: true },
      callbacks: { preBoot: (g) => g.registry.set("battle", battle) },
    });
    gameRef.current = game;
    const refit = () => {
      if (gameRef.current === game && game.scale) game.scale.refresh();
    };
    const disposeRecovery = installBattleCanvasRecovery(game, ref.current, refit, () => gameRef.current === game);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(refit) : null;
    observer?.observe(ref.current);
    const timers = [60, 250, 800, 2000].map((ms) => setTimeout(refit, ms));
    return () => {
      disposeRecovery();
      observer?.disconnect();
      timers.forEach(clearTimeout);
      scene.current = null;
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);
  return <div className="battle-canvas" ref={ref} data-environment={battle?.environment?.background || "tall-grass"} aria-label="Battle arena" />;
});
export default FfaArena;
