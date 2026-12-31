// The battlefield for a double battle: four Pokémon drawn on the same Emerald backdrop and animated with the same cartridge move
// animations as a single battle. It is a puppet: DoublesStage plays the battle's events one by one and tells it what to show
// (send out, move, hit, faint); every call returns a promise that settles when the animation is done.
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import Phaser from "phaser";
import { installBattleCanvasRecovery } from "./battle-canvas-recovery.js";
import { spriteId, spriteKey, spriteUrl, battleFrame, spriteName } from "./sprites";
import { playCry, playMoveEffect, playBattleEffect, startFinalMusic } from "./battle-audio";
import { EFFECT_SIZES as effects, moveAnimation } from "./move-animation";
import { MOVE_BACKGROUNDS, playMoveAnimation } from "./move-animation-player";
import { playbackPreferences, fixedMatchPacing } from "./battle-playback-preferences.js";
import { gamePreferences } from "./game-preferences";
import coords from "./emerald-battle-coordinates.json";
import { standOffset } from "./sprite-stand";
import { trace } from "./battle-trace";
import { loadDollArt, showDoll, hideDoll, dropDoll, flashDoll, breakDoll, isDoll, dollKey, dollOriginY } from "./substitute-doll";
import { growBattleSprite, loadBallArt, throwBall, ensureEntrySheet, playEntryFrames, entryLength, prepareStars, shinyStars, formFlash, loadTrainerArt, Trainers } from "./battle-fx";

// Where each Pokémon stands on the 720 x 336 field (feet), left to right as the player sees them, and how big it is drawn.
const SPOTS = {
  self: [[150, 336], [300, 336]],
  opponent: [[440, 196], [585, 180]],
};
// Platinum's two foes stand farther right and higher than the Emerald pair.
const SINNOH_SPOTS = {
  self: [[126, 336], [270, 326]],
  opponent: [[504, 156], [633, 145]],
};
const SIZE = 128; // two 64-pixel cartridge sprites side by side need to be smaller than the 192 of a single battle
const SCALE = SIZE / 64;
const keyOf = (side, slot) => `${side}${slot}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const DoublesArena = forwardRef(function DoublesArena({ battle, trainers = [], intro = false }, apiRef) {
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
      .then(() => scene.current?.markDolls());
  useImperativeHandle(apiRef, () => ({
    sendOut: (side, slot, mon, finalCue) => call("sendOut", side, slot, mon, finalCue),
    faint: (side, slot) => call("faint", side, slot),
    hit: (side, slot) => call("hit", side, slot),
    move: (info) => call("move", info),
    doll: (side, slot, phase) => call("doll", side, slot, phase),
    transform: (side, slot) => call("transform", side, slot),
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
        this.spots = this.game.registry.get("battle")?.environment?.theme === "sinnoh" ? SINNOH_SPOTS : SPOTS;
        this.fighters = {};
        this.hidden = {}; // users out of sight between the two turns of Fly, Dig, Dive
        this.species = {};
        this.subs = {}; // whose SUBSTITUTE doll is up, by slot
        this.loading = Promise.resolve();
        prepareStars(this);
        const applySpeed = () => {
          const speed = playbackPreferences(gamePreferences(), fixedMatchPacing(battle)).battleSpeed;
          ref.current?.setAttribute("data-playback-speed", String(speed));
          this.battleSpeed = speed;
          this.time.timeScale = speed;
          this.tweens.timeScale = speed;
        };
        applySpeed();
        window.addEventListener("rivals:preferences", applySpeed);
        this.events.once("shutdown", () => window.removeEventListener("rivals:preferences", applySpeed));
        const field = this.textures.get("emerald-field");
        const sinnoh = this.spots === SINNOH_SPOTS;
        if (!field.has("viewport")) field.add("viewport", 0, 0, sinnoh ? 112 : 0, 240, 112);
        this.add.image(0, 0, "emerald-field", "viewport").setOrigin(0, 0).setDisplaySize(720, 336).texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
        // The trainers stand where their Pokémon will, slide in at the opening and throw each ball.
        const at = (k) => this.spots[k.replace(/\d$/, "")][Number(k.slice(-1))];
        this.trainers = new Trainers(
          this,
          trainers.map((d) => {
            const spots = d.spots.map(at);
            return { ...d, x: spots.reduce((a, b) => a + b[0], 0) / spots.length, y: Math.max(...spots.map((b) => b[1])), size: SIZE, edge: d.back ? -150 : 870 };
          }),
        );
        this.introDone = intro ? this.trainers.stand() : Promise.resolve();
        scene.current = this;
        ready.current.resolve();
        const target = ref.current;
        this.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
          if (target?.isConnected && ref.current === target) target.dataset.ready = "true";
        });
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
      place(side, slot, mon, key) {
        const k = keyOf(side, slot);
        this.fighters[k]?.destroy();
        delete this.fighters[k];
        this.subs[k] = false;
        if (!this.textures.exists(key)) return null;
        const back = side === "self",
          [x, y] = this.spots[side][slot],
          id = spriteId(spriteName(mon)),
          offset = standOffset(key, id, back);
        const image = this.add
          .image(x, y + (offset || 0) * SCALE, key, "gen3-frame")
          .setOrigin(0.5, 1)
          .setDisplaySize(SIZE, SIZE)
          .setDepth(y);
        image.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
        image.homeX = image.x;
        image.homeY = image.y;
        this.fighters[k] = image;
        this.species[k] = spriteName(mon);
        this.hidden[k] = false;
        return image;
      }
      async sendOut(side, slot, mon, finalCue) {
        const k = keyOf(side, slot);
        const key = await this.ensure(mon, side === "self");
        await this.introDone;
        // A foe's front picture has Emerald's entrance frames; load them before the ball lands.
        const back = side === "self";
        const sheet = await ensureEntrySheet(this, mon, back);
        const previous = this.fighters[k];
        let recall = 0;
        if (previous?.visible && previous.alpha > 0 && !reduced()) {
          // A chosen switch recalls the one on the field: it shrinks away pink before the new one appears.
          // A substitute does not follow its Pokémon off the field: the doll is what gets recalled.
          const dollWas = isDoll(previous);
          const old = (dollWas ? this.add.image(previous.x, previous.y, previous.texture.key) : this.add.image(previous.x, previous.y, previous.texture.key, "gen3-frame")).setOrigin(0.5, dollWas ? dollOriginY(previous.doll?.back ?? side === "self") : 1).setDisplaySize(SIZE, SIZE).setTint(0xf298b7).setDepth(previous.depth);
          this.tweens.add({ targets: old, scaleX: 0.1, scaleY: 0.1, alpha: 0, duration: 200, onComplete: () => old.destroy() });
          previous.setVisible(false);
          recall = 220;
        }
        // The trainer's ball flies in and drops where the Pokémon will stand, as in a single battle.
        if (!reduced()) {
          if (recall) await this.pause(recall);
          const mine = side === "self",
            ratio = SIZE / 192,
            [x, y] = this.spots[side][slot],
            hand = this.trainers.prepare(k);
          if (hand) await this.pause(hand.wait);
          await throwBall(this, { fromX: hand ? hand.fromX : mine ? -30 : 750, fromY: hand ? hand.fromY : y - (mine ? 105 : 86) * ratio, toX: x + (mine ? 24 : -10) * ratio, toY: y - 26 * ratio, ratio });
        }
        const image = this.place(side, slot, mon, key);
        if (!image) return;
        if (finalCue) startFinalMusic(finalCue);
        playBattleEffect("se_ball_open");
        playCry(mon.species);
        if (!reduced()) {
          image.setTint(0xf7b6d6);
          growBattleSprite(this, image, SIZE, 240, 0.15);
          this.time.delayedCall(260, () => image.active && image.clearTint());
        }
        if (sheet) playEntryFrames(this, mon, image, sheet, back);
        // Shiny Pokémon sparkle as they appear.
        if (mon.shiny) this.time.delayedCall(reduced() ? 0 : 260, () => shinyStars(this, ref.current, image, SIZE));
        await this.pause(reduced() ? 80 : Math.max(mon.shiny ? 1100 : 560, entryLength(this, mon, back)));
      }
      // Castform: the Pokémon flashes white while "transformed!" is said.
      transform(side, slot) {
        const image = this.fighters[keyOf(side, slot)];
        formFlash(this, image);
        return this.pause(reduced() ? 180 : 650);
      }
      faint(side, slot) {
        const image = this.fighters[keyOf(side, slot)];
        if (!image?.active) return Promise.resolve();
        if (isDoll(image)) hideDoll(this, image);
        this.subs[keyOf(side, slot)] = false;
        playBattleEffect("se_faint");
        playCry(this.species[keyOf(side, slot)] || "");
        if (reduced()) image.setVisible(false);
        else this.tweens.add({ targets: image, y: image.y + 96, alpha: 0, duration: 420, onComplete: () => image.setVisible(false) });
        return this.pause(reduced() ? 60 : 480);
      }
      // A quick flicker for extra spread targets and damage without a move animation (poison, weather).
      hit(side, slot) {
        const image = this.fighters[keyOf(side, slot)];
        if (!image?.active || reduced()) return Promise.resolve();
        this.tweens.add({ targets: image, alpha: 0.25, duration: 70, yoyo: true, repeat: 3 });
        return this.pause(420);
      }
      pause(ms) {
        return new Promise((resolve) => this.time.delayedCall(ms, resolve));
      }
      move({ side, slot, tSide, tSlot, move, preparing, damage, miss, dollDrop }) {
        const k = keyOf(side, slot),
          a = this.fighters[k],
          target = this.fighters[keyOf(tSide, tSlot)] || a;
        if (!a?.active) return Promise.resolve();
        trace("anim", { move, damage, miss, preparing: !!preparing });
        const entry = moveAnimation(move, damage);
        const wasHidden = !!this.hidden[k],
          prepare = !!entry.prepare && (preparing ?? (!damage && !miss)),
          vanish = prepare && !!entry.vanish;
        this.hidden[k] = vanish;
        playMoveEffect(move, miss);
        // SUBSTITUTE: the Pokémon is replaced by the doll, which drops in and bounces on the ground line of its spot.
        if (dollDrop && !miss) {
          this.subs[k] = true;
          const dropped = dropDoll(this, a, { back: side === "self", size: SIZE, baseY: this.spots[side][slot][1], reduced: reduced() });
          return this.pause(dropped.duration);
        }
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
            self: side === "self",
            miss,
            prepare,
            vanish,
            reveal: wasHidden && !vanish,
            ghost: /^(gastly|haunter|gengar)$/i.test(this.species[k] || ""),
          });
        }
        this.time.delayedCall(plan.impact, () => {
          if (miss || !damage || reduced()) return;
          if (plan.shakes || !target.active) return;
          this.tweens.add({ targets: target, x: target.x + 6, duration: 50, yoyo: true, repeat: 2 });
        });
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
      // Which slots have a SUBSTITUTE doll on the field right now (for tests and the accessibility tree).
      markDolls() {
        if (!ref.current) return;
        ref.current.dataset.dolls = Object.keys(this.fighters)
          .filter((k) => isDoll(this.fighters[k]))
          .join(" ");
      }
      // The doll of a Pokémon that already made one: its announcement, a hit it takes, or its breaking.
      doll(side, slot, phase) {
        const k = keyOf(side, slot),
          image = this.fighters[k];
        if (!image?.active) return Promise.resolve();
        if (phase === "start") {
          if (!isDoll(image)) showDoll(this, image, { back: side === "self", size: SIZE, baseY: this.spots[side][slot][1] });
          this.subs[k] = true;
          return this.pause(reduced() ? 60 : 120);
        }
        if (phase === "hit") return this.pause(flashDoll(this, image, { reduced: reduced() }));
        this.subs[k] = false;
        return this.pause(breakDoll(this, image, { reduced: reduced() }));
      }
      // Puts any Pokémon the battle says is on the field but is not drawn yet, without an entrance (a resumed battle).
      async sync(state) {
        this.trainers?.dismiss();
        for (const side of ["self", "opponent"]) {
          const list = state?.[side === "self" ? "selfActive" : "opponentActive"] || [];
          for (let slot = 0; slot < 2; slot++) {
            const mon = list[slot];
            const k = keyOf(side, slot);
            if (!mon || mon.fainted || mon.hp <= 0) continue;
            if (this.fighters[k]?.active && this.species[k] === spriteName(mon)) {
              // The doll is up exactly when the battle state says (a doll the events missed is put right).
              const image = this.fighters[k];
              if (!!mon.sub && !isDoll(image)) showDoll(this, image, { back: side === "self", size: SIZE, baseY: this.spots[side][slot][1] });
              else if (!mon.sub && isDoll(image)) hideDoll(this, image);
              this.subs[k] = !!mon.sub;
              if (mon.hiddenWhileCharging !== undefined) {
                this.hidden[k] = mon.hiddenWhileCharging;
                image.setAlpha(mon.hiddenWhileCharging ? 0 : 1);
              }
              continue;
            }
            const key = await this.ensure(mon, side === "self");
            const image = this.place(side, slot, mon, key);
            if (image && mon.hiddenWhileCharging !== undefined) {
              this.hidden[k] = mon.hiddenWhileCharging;
              image.setAlpha(mon.hiddenWhileCharging ? 0 : 1);
            }
            if (image && mon.sub) {
              showDoll(this, image, { back: side === "self", size: SIZE, baseY: this.spots[side][slot][1] });
              this.subs[k] = true;
            }
          }
        }
      }
    }
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: ref.current,
      width: 720,
      height: 336,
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
export default DoublesArena;
