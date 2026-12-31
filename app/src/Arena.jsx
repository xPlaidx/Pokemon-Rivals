import React, { useEffect, useRef } from "react";
import Phaser from "phaser";
import { installBattleCanvasRecovery } from "./battle-canvas-recovery.js";
import { spriteId, spriteKey, spriteUrl, battleFrame, preferredSpriteStyle, spriteName } from "./sprites";
import { visualItemUrl } from "./visual-assets";
import { entrySheet, queueEntrySheet, playEntryFrames, entryLength, growBattleSprite, loadThrownBall } from "./battle-fx";
import { ballThrowText } from "../shared/ball-art.js";
import {
  playCry,
  stopBattleAudio,
  setBattleMusic,
  startFinalMusic,
  playMoveEffect,
  playBattleEffect,
  playShinyEntryChime,
} from "./battle-audio";
import { finalOpponentCue, victoryMusicKind } from "./adaptive-battle-rules.js";
import { EFFECT_SIZES as effects, moveAnimation } from "./move-animation";
import { MOVE_BACKGROUNDS, playMoveAnimation } from "./move-animation-player";
import { playbackPreferences, fixedMatchPacing } from "./battle-playback-preferences.js";
import { gamePreferences } from "./game-preferences";
import { trace } from "./battle-trace";
import { textHoldMs } from "./battle-text-timing";
import { FAINT_ANIMATION_MS, FAINT_PAUSE_MS, FAINT_HANDOFF_SAVINGS_MS, useFaintHandoff } from "../shared/battle-pacing.js";
import { haptic } from "./haptics";
import { hapticPattern } from "./polish";
import { avatarSendout, avatarPortrait, ALL_AVATARS } from "./avatar";
import coords from "./emerald-battle-coordinates.json";
import { standOffset } from "./sprite-stand";
import { loadDollArt, showDoll, hideDoll, dropDoll, flashDoll, breakDoll, isDoll, dollKey, dollOriginY } from "./substitute-doll";
import { addBattleBall } from "./battle-ball";
export default function Arena({
  battle,
  playIntro,
  skipInitialSelfEntry = false,
  onIntroStarted,
  onMessage,
  onPresentationChange,
  onSwitchPresented,
  onImpact,
  onMoveCue,
  onStatus,
}) {
  const ref = useRef(),
    gameRef = useRef(),
    callbacks = useRef();
  callbacks.current = { onMessage, onPresentationChange, onSwitchPresented, onMoveCue, onImpact, onStatus };
  useEffect(() => {
    class Field extends Phaser.Scene {
      preload() {
        loadDollArt(this);
        this.load.image(
          "emerald-field",
          `${import.meta.env.BASE_URL}emerald/battle/${this.game.registry.get("battle")?.environment?.backdrop || this.game.registry.get("battle")?.environment?.background || "tall-grass"}.png`,
        );
        this.load.spritesheet("trainer-back", avatarSendout(this.game.registry.get("battle")?.selfAvatar), {
          frameWidth: 64,
          frameHeight: 64,
        });
        // The opponent trainer's own FireRed picture when fighting a Kanto trainer.
        const opponentPic = this.game.registry.get("battle")?.trainer?.pic;
        // A friend's trainer wears the picture that friend chose.
        const friendAvatar = this.game.registry.get("battle")?.opponentAvatar;
        this.load.image(
          "trainer-front",
          !opponentPic && ALL_AVATARS.some((a) => a.id === friendAvatar)
            ? avatarPortrait(friendAvatar)
            : `${import.meta.env.BASE_URL}emerald/${opponentPic ? `trainers/${opponentPic}` : "avatars/red-portrait"}.png`,
        );
        this.load.image(
          "poke-ball",
          visualItemUrl("poke_ball", "items", preferredSpriteStyle()),
        );
        this.load.image(
          "great-ball",
          visualItemUrl("great_ball", "items", preferredSpriteStyle()),
        );
        this.load.image(
          "ultra-ball",
          visualItemUrl("ultra_ball", "inventory", preferredSpriteStyle()),
        );
        this.load.image(
          "master-ball",
          visualItemUrl("master_ball", "inventory", preferredSpriteStyle()),
        );
        for (const [name, size] of Object.entries(effects))
          if (name === "gold_stars")
            this.load.image(
              "fx-gold_stars",
              `${import.meta.env.BASE_URL}emerald/battle/effects/gold_stars.png`,
            );
          else
            this.load.spritesheet(
              `fx-${name}`,
              `${import.meta.env.BASE_URL}emerald/battle/effects/${name}.png`,
              { frameWidth: size, frameHeight: size },
            );
        // Every cartridge move-animation sheet, packed into one atlas.
        this.load.atlas(
          "mv",
          `${import.meta.env.BASE_URL}emerald/battle/anims/atlas.png`,
          `${import.meta.env.BASE_URL}emerald/battle/anims/atlas.json`,
        );
        for (const key of MOVE_BACKGROUNDS)
          this.load.image(
            `mvbg-${key}`,
            `${import.meta.env.BASE_URL}emerald/battle/anims/bg/${key}.png`,
          );
        this.queue(this.game.registry.get("battle"));
      }
      queue(state) {
        for (const [mon, back] of [
          [state?.opponent, false],
          [state?.self, true],
        ]) {
          if (!mon) continue;
          if (!this.load.isLoading() && !this.failed?.has(entrySheet(mon, back))) queueEntrySheet(this, mon, back);
          const options = { back, shiny: mon.shiny },
            key = spriteKey(spriteName(mon, true), options);
          if (
            !this.textures.exists(key) &&
            !this.load.isLoading() &&
            !this.failed?.has(key)
          )
            this.load.image(key, spriteUrl(spriteName(mon, true), options));
        }
      }
      create() {
        const stars = this.textures.get("fx-gold_stars");
        stars.add(0, 0, 0, 0, 16, 16);
        stars.add(1, 0, 0, 16, 8, 8);
        this.failed = new Set();
        // Users that are out of sight between the two turns of Fly, Dig, Dive.
        this.hiddenMons = {};
        // Whose SUBSTITUTE doll is up (drawn in place of the Pokémon), as the events have played so far.
        this.subs = {};
        this.onField = {};
        this.fainted = {};
        this.fracNow = {}; // each side's HP bar as a fraction, as the events have drawn it so far
        // Battle speed (Settings > Battle Settings) scales every timer and tween.
        const applySpeed = () => {
          this.battleSpeed = playbackPreferences(gamePreferences(), fixedMatchPacing(this.game.registry.get("battle"))).battleSpeed;
          ref.current?.setAttribute("data-playback-speed", String(this.battleSpeed));
          this.time.timeScale = this.battleSpeed;
          this.tweens.timeScale = this.battleSpeed;
        };
        applySpeed();
        window.addEventListener("rivals:preferences", applySpeed);
        this.events.once("shutdown", () =>
          window.removeEventListener("rivals:preferences", applySpeed),
        );
        this.load.on("loaderror", (f) => this.failed.add(f.key));
        // Keep the canvas hidden until a real frame has been drawn; a fresh
        // WebGL canvas shows as a black band while the scene is still loading.
        this.reveal = () => {
          const show = () => {
            if (ref.current) ref.current.dataset.ready = "true";
          };
          this.game.events.once(Phaser.Core.Events.POST_RENDER, show);
          setTimeout(show, 1500);
        };
        this.load.on("complete", () => {
          // Later trainer Pokémon may load while events are playing, when paint()
          // is deliberately deferred. Give every loaded mon its 64px battle crop
          // before a send-out uses it, or Phaser falls back to the padded 96px image.
          for (const key of Object.keys(this.textures.list)) {
            if (!/^gen[34](?:-back)?(?:-shiny)?\//.test(key)) continue;
            const texture = this.textures.get(key);
            if (!texture.has("gen3-frame"))
              texture.add("gen3-frame", 0, ...battleFrame(texture.key));
          }
          // A late-loading picture must not redraw the field from the newest state while the events are still playing
          // (it showed the next Pokémon before the last one had fainted).
          if (this.painted) this.repaint();
          else this.paint();
          this.playNext();
          this.reveal();
        });
        this.fighters = {};
        this.departing = {};
        this.presented = {};
        this.lastEventId = Math.max(
          -1,
          ...(this.game.registry.get("battle")?.events || []).map((e) => e.id),
        );
        this.pending = [];
        this.playing = false;
        this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.intro = playIntro && this.game.registry.get("battle")?.turn === 1;
        if (!this.intro) {
          ref.current.dataset.entrySelf = "ready";
          ref.current.dataset.entryOpponent = "ready";
        }
        if (playIntro) onIntroStarted?.();
        this.revealed = new Set();
        if (skipInitialSelfEntry) {
          this.revealed.add("self");
          ref.current.dataset.entrySelf = "ready";
        }
        // The trainer(s) are already standing in the arena when the battle opens
        // (paint() draws them, and again whenever it redraws the field).
        this.trainerSprites = {};
        this.trainerStanding = {};
        if (this.intro && !this.reduced) {
          const kind = this.game.registry.get("battle")?.kind;
          this.trainerStanding.self = !skipInitialSelfEntry;
          if (kind && kind !== "wild") this.trainerStanding.opponent = true;
        }
        this.paint();
        if (!this.load.isLoading()) this.reveal();
        // Cartridge opening: each trainer slides in from their own edge before anyone is sent out.
        const slideIn = this.intro && !this.reduced && !skipInitialSelfEntry ? 650 : 0;
        if (slideIn)
          for (const who of ["self", "opponent"]) {
            const sprite = this.trainerSprites?.[who];
            if (!sprite) continue;
            const home = sprite.x;
            sprite.setX(who === "self" ? -150 : 870);
            this.tweens.add({
              targets: sprite,
              x: home,
              duration: slideIn,
              ease: "Cubic.easeOut",
            });
          }
        if (this.intro) {
          this.pending.push(
            { kind: "entry", target: "opponent" },
            ...(!skipInitialSelfEntry ? [{ kind: "entry", target: "self" }] : []),
          );
          if (slideIn)
            this.time.delayedCall(slideIn + 150, () => this.playNext());
          else this.playNext();
        } else this.playNext();
        this.catchListener = (event) => this.capture(event.detail);
        window.addEventListener("rivals:throw-ball", this.catchListener);
        this.game.events.on("battle-events", this.receive, this);
        this.game.events.on("snapshot", this.repaint, this);
        this.events.once("shutdown", () => {
          clearTimeout(this.holdTimer);
          clearTimeout(this.pyramidRevealTimer);
          this.captureComplete?.();
          window.removeEventListener("rivals:throw-ball", this.catchListener);
          this.game.events.off("battle-events", this.receive, this);
          this.game.events.off("snapshot", this.repaint, this);
        });
      }
      pyramidPhase(phase){
        this.pyramidRecruitPhase=phase;
        if(ref.current)ref.current.dataset.pyramidRecruitPhase=phase;
      }
      showPyramidRecruit(show){
        const target=this.fighters.opponent;
        if(!target?.active)return;
        this.tweens.killTweensOf(target);
        if(target.homeY!==undefined)target.setY(target.homeY);
        target.setX(528).setDisplaySize(192,192).setAlpha(1).setVisible(show);
        if(show)target.setTint(0xcdd1d8);else target.clearTint();
        if(ref.current)ref.current.dataset.pyramidRecruitVisible=String(show);
      }
      revealPyramidRecruit(){
        // A catchable wild opponent never sinks out of the battlefield.
        // Restored encounters use the identical weakened stance.
        this.showPyramidRecruit(true);
        this.pyramidPhase("available");
        return Promise.resolve();
      }
      leavePyramidRecruit(){
        const target=this.fighters.opponent;
        this.pyramidPhase("gone");
        if(!target?.active)return;
        if(this.reduced){this.showPyramidRecruit(false);return;}
        this.tweens.killTweensOf(target);
        this.tweens.add({targets:target,y:target.y+22,alpha:0,duration:180,ease:"Cubic.easeIn",onComplete:()=>this.showPyramidRecruit(false)});
      }
      async capture({ ball: kind, trainer, outcome, complete, species, pyramid=false }) {
        if(pyramid){
          if(this.capturing||this.pyramidRecruitPhase!=="available"||!this.game.registry.get("battle")?.pyramidCapture){complete();return;}
          this.capturing=true;this.captureComplete=complete;
          this.pyramidPhase("capturing");
        }
        const foe = species ? String(species).toUpperCase() : "The Pokémon";
        const delay = (ms) =>
          new Promise((resolve) => this.time.delayedCall(ms, resolve));
        const tween = (config) =>
          new Promise((resolve) =>
            this.tweens.add({ ...config, onComplete: resolve }),
          );
        // Load the ball's picture BEFORE looking at the Pokémon: a picture that was not loaded yet finishes loading with a
        // full redraw of the field, which replaces the Pokémon's image. A target picked up earlier would then be a dead
        // copy: it shrinks and hides while the Pokémon the player sees stays put under the ball.
        const preloaded=pyramid?({basic:"poke-ball",great:"great-ball",ultra:"ultra-ball"})[kind]:null;
        const texture = preloaded&&this.textures.exists(preloaded)?preloaded:await loadThrownBall(this, kind);
        const target = this.fighters.opponent;
        if (!target) {
          this.capturing=false;this.captureComplete=null;complete();
          return;
        }
        // Settle the Pokémon: a move animation or entry frame still running would carry it off its spot (or put its size
        // back) while the ball closes on it.
        // The ready Pyramid target is already at its stable presentation
        // frame. Do not redraw/reveal it a second time on Throw.
        this.tweens.killTweensOf(target);
        target.setDisplaySize(192, 192);
        const baseScale = target.scaleX, baseScaleY=target.scaleY;
        const compactScale=pyramid?baseScale*.1:.1, compactScaleY=pyramid?baseScaleY*.1:.1;
        if (target.homeY !== undefined) target.setY(target.homeY);
        target.setAlpha(1).clearTint();
        if(pyramid)target.setVisible(true);
        const endX = target.x,
          standY = target.y,
          // The ball closes on the middle of the Pokémon as it is drawn (feet at standY, so a flier or a tall one differs).
          midY = standY - target.displayHeight * 0.5,
          ground = Math.min(standY, 216) - 16;
        this.announce(ballThrowText(trainer, kind));
        const ball = addBattleBall(this, 20, 315, texture).setDepth(8);
        // Anchor by the painted bottom, including taller or wider ball artwork.
        const landedBallY = ground - ball.displayHeight / 2;
        this.captureComplete = complete;
        ref.current.dataset.ballThrow = "true";
        ref.current.dataset.captureBall = kind;
        ref.current.dataset.capturePhase = "throw";
        if(pyramid)ref.current.dataset.pyramidBallVisible="true";
        delete ref.current.dataset.captureRocks;
        playBattleEffect("se_ball_throw");
        haptic("light");
        let keepBall=false;
        try {
          if (!this.reduced) {
            await new Promise((resolve) =>
              this.tweens.addCounter({
                from: 0,
                to: 1,
                duration: 480,
                onUpdate: (t) => {
                  const f = t.getValue();
                  ball
                    .setPosition(
                      20 + (endX - 20) * f,
                      315 +
                        (midY - 315) * f -
                        Math.sin(f * Math.PI) * 140,
                    )
                    .setAngle(f * 360);
                },
                onComplete: resolve,
              }),
            );
            ball.setAngle(0);
            ref.current.dataset.capturePhase = "absorb";
            playBattleEffect("se_ball_open");
            haptic("medium");
            ball.setPosition(endX, midY);
            target.setTint(0xffcce6);
            // The Pokémon is drawn from its feet, so it also rises to the ball: it shrinks INTO the ball, not into the ground.
            await tween({
              targets: target,
              scaleX: compactScale,
              scaleY: compactScaleY,
              // The sprite's origin is its feet; its center meets the ball.
              y: pyramid?midY+target.displayHeight*.05:midY,
              alpha: 0,
              duration: 200,
            });
            target.setVisible(false);
            if(pyramid)ref.current.dataset.pyramidRecruitVisible="false";
            await tween({
              targets: ball,
              y: landedBallY,
              duration: 320,
              ease: "Bounce.easeOut",
            });
          } else {
            ball.setPosition(endX, landedBallY);
            target.setVisible(false);
            if(pyramid)ref.current.dataset.pyramidRecruitVisible="false";
          }
          const result = await outcome;
          if (result.error) {
            if(pyramid){
              // A disputed response cannot create another throw. Restore
              // presentation once, then the caller reads authoritative state.
              ball.setVisible(false);ref.current.dataset.pyramidBallVisible="false";
              target.setVisible(true).setAlpha(0).setScale(compactScale,compactScaleY).setY(landedBallY+192*.05).clearTint();
              if(this.reduced)target.setAlpha(1).setScale(baseScale,baseScaleY).setY(standY);
              else await tween({targets:target,scaleX:baseScale,scaleY:baseScaleY,y:standY,alpha:1,duration:220});
              target.setTint(0xcdd1d8);this.pyramidPhase("available");ref.current.dataset.pyramidRecruitVisible="true";
            }else target.setVisible(true).setAlpha(1).setScale(baseScale).setY(standY).clearTint();
            return;
          }
          ref.current.dataset.capturePhase = "rocking";
          // A Master Ball cannot fail, so it skips the rocking: the catch is instant.
          const rocks = this.reduced || kind === "master" ? 0 : 3;
          for (let i = 0; i < rocks; i++) {
            ref.current.dataset.captureRocks = String(i + 1);
            hapticPattern("ballshake");
            await new Promise((resolve) =>
              this.tweens.addCounter({
                from: 0,
                to: 1,
                duration: 390,
                onUpdate: (t) => {
                  const f = t.getValue(),
                    sway = Math.sin(f * Math.PI * 2) * Math.sin(f * Math.PI);
                  ball.setAngle(sway * 27).setX(endX + sway * 9);
                },
                onComplete: resolve,
              }),
            );
            ball.setAngle(0).setX(endX);
            await delay(180);
          }
          if (result.caught) {
            ref.current.dataset.capturePhase = "caught";
            hapticPattern("catch");
            this.announce(`Gotcha! ${foe} was caught!`);
            ball.setTint(0xe2e8c7);
            if (!this.reduced)
              this.shinyStars({ x: endX, y: ground + 65, active: true });
            // Keep the caught ball on the field for this completed receipt;
            // do not delete it at the precise frame that the summary changes.
            if(pyramid){keepBall=true;this.pyramidCaughtBall=ball;this.pyramidPhase("caught");}
            await delay(this.reduced ? 100 : pyramid?Math.max(320,textHoldMs(`Gotcha! ${foe} was caught!`,false,false,false)*this.battleSpeed):320);
          } else {
            ref.current.dataset.capturePhase = "breakout";
            playBattleEffect("se_ball_open");
            haptic("strong");
            // A failed ball opens first; the Pokémon expands out of its
            // center. Never leave a second closed ball underneath the Pokémon.
            if(pyramid){ball.setVisible(false);ref.current.dataset.pyramidBallVisible="false";}
            target.setVisible(true).setAlpha(0).setScale(compactScale,compactScaleY).setY(pyramid?landedBallY+192*.05:ground).clearTint();
            if (this.reduced) target.setAlpha(1).setScale(baseScale,baseScaleY).setY(standY);
            else
              await tween({
                targets: target,
                scaleX: baseScale,
                scaleY: baseScaleY,
                y: standY,
                alpha: 1,
                duration: 220,
              });
            this.announce(`Oh no! ${foe} broke free!`);
            if(pyramid){
              ref.current.dataset.pyramidRecruitVisible="true";
              await delay(this.reduced?80:Math.max(450,textHoldMs(`Oh no! ${foe} broke free!`,false,false,false)*this.battleSpeed));
              if(result.fled){
                ref.current.dataset.capturePhase="fled";
                this.announce(`${foe} fled!`);
                if(!this.reduced)await tween({targets:target,x:830,alpha:0,duration:360,ease:"Cubic.easeIn"});
                this.showPyramidRecruit(false);this.pyramidPhase("gone");
                await delay(this.reduced?80:Math.max(350,textHoldMs(`${foe} fled!`,false,false,false)*this.battleSpeed));
              }else if(result.exhausted){
                if(!this.reduced)await tween({targets:target,alpha:0,y:standY+22,duration:180});
                this.showPyramidRecruit(false);this.pyramidPhase("gone");
              }else{target.setTint(0xcdd1d8);this.pyramidPhase("available");}
            }
          }
        } finally {
          if(!keepBall){ball.destroy();if(pyramid&&ref.current)ref.current.dataset.pyramidBallVisible="false";}
          this.capturing=false;
          this.captureComplete = null;
          complete();
        }
      }
      receive() {
        const state = this.game.registry.get("battle"),
          events = state.events || [];
        // Schedule later hits at their own log positions, not ahead of an
        // intervening item activation/heal. Resist berries are a legitimate
        // pre-damage activation, so announce the move and play their cue first.
        const scheduledHits = new Map();
        for (let i = 0; i < events.length; i++) {
          const e = events[i];
          if (e.id > this.lastEventId && scheduledHits.has(e.id)) {
            this.pending.push(scheduledHits.get(e.id));
            continue;
          }
          // Poison, sandstorm, recoil and the like: its own line, then its own HP drop (see "residual" in playNext).
          if (e.id > this.lastEventId && (e.kind === "-heal" || (e.kind === "-damage" && e.residual))) {
            const fracOf = e.hpAfter === 0 ? 0 : e.maxhpAfter ? e.hpAfter / e.maxhpAfter : null;
            this.pending.push({
              kind: e.kind === "-heal" ? "heal" : "residual",
              id: e.id,
              target: e.target,
              side: state.side || "p1",
              text: e.residualText || null,
              drain: fracOf == null ? null : { side: e.target === (state.side || "p1") ? "self" : "opponent", frac: fracOf },
            });
            continue;
          }
          if (
            e.id <= this.lastEventId ||
            !["move", "switch", "faint", "message", "form", "sub"].includes(e.kind)
          )
            continue;
          const next = events.findIndex(
            (v, j) => j > i && ["move", "switch", "faint"].includes(v.kind),
          );
          const following = events.slice(
            i + 1,
            next < 0 ? events.length : next,
          );
          // A multi-hit move plays its animation once for each hit that landed, and the HP bar drops after every hit (the
          // damage events carry the HP each hit left). Poison and other end-of-turn damage is not a hit.
          const hitEvents = following.filter((v) => v.kind === "-damage" && v.target === e.target && !v.residual);
          const landed = hitEvents.length;
          const most = e.kind === "move" ? moveAnimation(e.move, true).hits : 0;
          const plays = most && landed > 1 ? Math.min(most, landed) : landed > 0 ? 1 : 0;
          const dside = e.target === (state.side || "p1") ? "self" : "opponent";
          // The bar after the move's last hit comes from the battle state (empty when the very next event is that Pokémon
          // fainting); the bar after an earlier hit comes from that hit's own event.
          const afterHit = (v) => (v?.hpAfter === 0 ? 0 : v?.maxhpAfter ? v.hpAfter / v.maxhpAfter : null);
          let drain = null;
          if (e.kind === "move" && landed > 0) {
            // What the move's last hit left (its own damage event), never the end-of-turn state: poison, a sandstorm or the
            // other Pokémon's move can change HP later in the same turn, and that must not drain the bar early.
            const own = afterHit(hitEvents[plays - 1]);
            const nextEvent = next < 0 ? null : events[next],
              mon = state[dside];
            drain = {
              side: dside,
              frac: own != null ? own : nextEvent?.kind === "faint" && nextEvent.target === e.target ? 0 : mon?.maxhp ? mon.hp / mon.maxhp : 1,
            };
          }
          const preHitBerry = e.kind === "move" && landed > 0 &&
            following.some(v => v.id < hitEvents[0].id && v.itemActivation?.preDamage);
          if (preHitBerry) this.pending.push({ ...e, kind: "moveAnnounce", side: state.side || "p1" });
          const queueHit = (hitEvent, queued, first) => {
            if (first && !preHitBerry) this.pending.push(queued);
            else scheduledHits.set(hitEvent.id, queued);
          };
          for (let hit = 1; hit < plays; hit++) {
            const frac = afterHit(hitEvents[hit - 1]);
            queueHit(hitEvents[hit - 1], {
              ...e,
              side: state.side || "p1",
              damage: true,
              miss: false,
              failure: null,
              repeat: hit,
              announced: !!preHitBerry,
              announceRepeat: hit > 1 && following.some(v => v.id > hitEvents[hit-2].id && v.id < hitEvents[hit-1].id && v.itemActivation),
              last: false,
              drain: frac == null ? null : { side: dside, frac },
            }, hit === 1);
          }
          // A substitute takes the hit (or breaks) instead of the Pokémon: the move still lands, but no HP bar moves.
          const absorbed =
            e.kind === "move" &&
            landed === 0 &&
            following.some((v) => v.kind === "sub" && v.phase !== "start" && v.target === e.target && v.targetSlot === e.targetSlot);
          // The move that makes the doll: the doll drops in as its animation, and its HP cost is not a hit.
          const dollDrop = e.kind === "move" && following.some((v) => v.kind === "sub" && v.phase === "start" && v.actor === e.actor);
          // A landed hit or a hit on Substitute is proof of success, even when a later effect fails.
          const failed = e.kind === "move" && !landed && !absorbed && !dollDrop;
          const queued = {
            ...e,
            side: state.side || "p1",
            finalMusicCue: e.kind === "switch" && e.target !== (state.side || "p1") &&
              finalOpponentCue(state, events.slice(i + 1)),
            drain,
            repeat: plays > 1 ? plays : 0,
            announced: !!preHitBerry,
            announceRepeat: plays > 1 && following.some(v => v.id > hitEvents[plays-2].id && v.id < hitEvents[plays-1].id && v.itemActivation),
            absorbed,
            dollDrop,
            damage: landed > 0 || absorbed,
            failure: failed && following.some((v) => v.kind === "-immune")
              ? "It had no effect!"
              : failed && following.some((v) => v.kind === "-fail")
                ? "But it failed!"
                : null,
            miss: failed && following.some((v) =>
              ["-miss", "-immune", "-fail"].includes(v.kind),
            ),
          };
          if (e.kind === "move" && landed > 0) queueHit(hitEvents[plays - 1], queued, plays === 1);
          else this.pending.push(queued);
        }
        this.lastEventId = Math.max(
          this.lastEventId,
          ...events.map((e) => e.id),
        );
        this.playNext();
      }
      announce(text, faintHandoff = false) {
        // However fast the battle runs, a line stays up until it has been typed out and read (see playNext).
        this.holdUntil = performance.now() + textHoldMs(text, this.reduced, faintHandoff, fixedMatchPacing(this.game.registry.get("battle")));
        trace("text", { text });
        callbacks.current.onMessage(text);
      }
      // Which side's SUBSTITUTE doll is on the field right now (for tests and the accessibility tree).
      markDolls() {
        if (!ref.current) return;
        for (const side of ["self", "opponent"])
          ref.current.dataset[side === "self" ? "dollSelf" : "dollOpponent"] = String(isDoll(this.fighters[side]));
      }
      complete(delay = 200) {
        this.markDolls();
        this.time.delayedCall(delay, () => {
          this.markDolls();
          this.playing = false;
          this.playNext();
        });
      }
      effect(
        name,
        x,
        y,
        scale = 3,
        { life = 400, frames, loop = false, flip = false } = {},
      ) {
        const key = `fx-${name}`;
        if (!this.textures.exists(key)) return null;
        const fx = this.add
          .sprite(x, y, key, frames?.[0]?.[0] || 0)
          .setScale(scale)
          .setDepth(5)
          .setFlipX(flip);
        fx.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
        const count = this.textures.get(key).frameTotal - 1;
        const sequence =
          frames || Array.from({ length: count }, (_, i) => [i, 67]);
        // Respect individual source frame holds, including Vine Whip's final 6-frame hold.
        const cycle = sequence.reduce((sum, f) => sum + f[1], 0);
        const cycles = loop ? Math.ceil(life / cycle) : 1;
        for (let c = 0; c < cycles; c++) {
          let elapsed = c * cycle;
          for (const [frame, hold] of sequence) {
            if (elapsed < life)
              this.time.delayedCall(elapsed, () => {
                if (fx.active) fx.setFrame(frame);
              });
            elapsed += hold;
          }
        }
        this.time.delayedCall(life, () => fx.destroy());
        return fx;
      }
      animateMove(e, a, target, self) {
        const entry = moveAnimation(e.move, e.damage);
        trace("anim", { move: e.move, damage: e.damage, miss: e.miss, repeat: e.repeat, preparing: !!e.preparing });
        ref.current.dataset.animationKind = entry.kind;
        ref.current.dataset.animationScript = entry.script || "";
        const who = self ? "self" : "opponent",
          wasHidden = !!this.hiddenMons[who],
          prepare = !!entry.prepare && (e.preparing ?? (!e.damage && !e.miss)),
          vanish = prepare && !!entry.vanish;
        this.hiddenMons[who] = vanish;
        // SUBSTITUTE: the Pokémon is replaced by the doll, which drops in and bounces.
        if (e.dollDrop && !e.miss) {
          this.subs[who] = true;
          return { kind: entry.kind, shakes: true, ...dropDoll(this, a, { back: self, size: 192, baseY: self ? 336 : 216, reduced: this.reduced }) };
        }
        if (this.reduced) {
          a.setAlpha(vanish ? 0 : 1);
          return { kind: entry.kind, impact: 120, duration: 450 };
        }
        if (this.textures.exists("mv"))
          this.textures.get("mv").setFilter(Phaser.Textures.FilterMode.NEAREST);
        // A two-turn move's first turn (no damage, not a miss) plays its charge-up.
        return playMoveAnimation(this, entry, {
          attacker: a,
          target,
          self,
          miss: e.miss,
          prepare,
          vanish,
          reveal: wasHidden && !vanish,
          // Curse plays its Ghost script only for a Ghost-type user.
          ghost: /^(gastly|haunter|gengar)$/i.test(
            this.game.registry.get("battle")?.[self ? "self" : "opponent"]
              ?.species || "",
          ),
        });
      }
      shinyStars(a, entrance = false) {
        if (!a.active || !ref.current) return;
        ref.current.dataset.shinySparkle = "true";
        if (entrance && a.visible) playShinyEntryChime();
        if (this.reduced) {
          this.effect("gold_stars", a.x + 45, a.y - 100, 2, {
            life: 250,
            frames: [[0, 250]],
          });
          return;
        }
        // Emerald's gold stars, but as one twinkling burst scattered over the Pokémon (stars popping up one after
        // another around a circle looks like a loading spinner).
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
          this.time.delayedCall(n * 45, () => {
            if (!a.active) return;
            const fx = this.effect("gold_stars", a.x + dx, a.y + dy, 0.4, {
              life: 520,
              frames: [[scale === 3 ? 0 : 1, 520]],
            });
            if (!fx) return;
            fx.setAngle(-14 + Math.random() * 28);
            this.tweens.add({
              targets: fx,
              scale: scale * (scale === 3 ? 1 : 1.4),
              duration: 170,
              ease: "Back.easeOut",
            });
            this.tweens.add({
              targets: fx,
              y: fx.y - 14,
              alpha: 0,
              delay: 200,
              duration: 320,
            });
          });
        });
      }
      playNext() {
        if (this.playing || this.capturing) return;
        // Do not replace the line on screen before it has finished typing: battle speed only speeds up the animations.
        const wait = (this.holdUntil || 0) - performance.now();
        if (wait > 0) {
          if (!this.holdTimer)
            this.holdTimer = setTimeout(() => {
              this.holdTimer = null;
              this.playNext();
            }, wait + 5);
          return;
        }
        // A switch receipt is presented only after both its animation and
        // narration have completed, immediately before the next queued event.
        // This is not a turn-complete receipt and cannot unlock actions.
        if (this.presentedSwitchReceipt) {
          const receipt = this.presentedSwitchReceipt;
          this.presentedSwitchReceipt = null;
          trace("switch-presented", receipt);
          callbacks.current.onSwitchPresented?.(receipt);
        }
        const state = this.game.registry.get("battle");
        if (!this.pending.length) {
          // Late texture loads must not repeat the victory prompt after
          // the capture sequence has taken ownership of the ended arena.
          if(state.pyramidWild&&state.ended&&this.pyramidRevealed&&["available","caught","gone"].includes(this.pyramidRecruitPhase))return;
          if (state.ended)
            setBattleMusic(
              state.opponent?.hp === 0 && state.self?.hp > 0 ? "victory" : null,
              { victoryKind: victoryMusicKind(state) },
            );
          this.settlePaint();
          this.syncDolls(state);
          for (const who of ["self", "opponent"]) {
            const hidden = state[who]?.hiddenWhileCharging;
            if (hidden !== undefined && this.fighters[who]?.active && !this.fainted[who]) {
              this.hiddenMons[who] = hidden;
              this.fighters[who].setAlpha(hidden ? 0 : 1);
            }
          }
          this.announce(
            state.ended
              ? state.winner
                ? !state.spectator && state.self?.trainer && state.winner !== state.self.trainer
                  ? `${state.self.trainer} blacked out!`
                  : `${state.winner} won the battle!`
                : "The battle ended in a draw."
              : state.spectator ? "Waiting for the trainers…"
              : state.self && state.self.hp <= 0
                ? "Choose your next\nPOKéMON." // the active Pokémon fainted: do not ask what it will do
                : `What will\n${(state.self?.name || state.self?.species || "your Pokémon").toUpperCase()} do?`,
          );
          // The prompt is not a line that has to be read before the next events can play.
          if(state.pyramidWild&&state.ended&&state.pyramidCapture&&!this.pyramidRevealed){
            this.pyramidRevealed=true;
            this.playing=true;
            this.pyramidPhase("victory");
            // Keep the weakened sprite on the field while the victory line settles.
            this.pyramidRevealTimer=setTimeout(async()=>{
              this.holdUntil=0;
              await this.revealPyramidRecruit();
              if(!this.sys.isActive())return;
              this.playing=false;
              callbacks.current.onPresentationChange(false,this.lastEventId);
            },this.reduced||state.pyramidRestored?0:Math.max(0,this.holdUntil-performance.now()));
            return;
          }
          this.holdUntil = 0;
          callbacks.current.onPresentationChange(false, this.lastEventId);
          return;
        }
        callbacks.current.onPresentationChange(true);
        const e = this.pending.shift();
        if (e.kind === "residual" || e.kind === "heal") {
          this.playing = true;
          const side = e.target === (e.side || state.side || "p1") ? "self" : "opponent";
          if (e.text) this.announce(e.text);
          // The line comes first; the bar drops a moment later and the next thing waits for it.
          const lead = this.reduced ? 80 : 350;
          this.time.delayedCall(lead, () => {
            if (e.drain) {
              trace(e.kind === "heal" ? "heal" : "hit", { side, frac: e.drain.frac });
              // Explicit event fraction: never read the end-of-turn HP here.
              callbacks.current.onImpact(side, "hit", e.drain.frac);
            }
          });
          const wait = e.drain ? this.drainWait(e, { impact: lead, duration: lead }) : 0;
          this.complete(Math.max(this.reduced ? 280 : 700, lead + wait + (e.kind === "heal" ? 400 : 0)));
          return;
        }
        if (e.kind === "message") {
          if (e.statusChange) callbacks.current.onStatus?.(e.statusChange.side===(state.side||"p1")?"self":"opponent",e.statusChange);
          this.playing = true;
          this.announce(e.text);
          this.complete(this.reduced ? 280 : 950);
          return;
        }
        const self = e.actor === (e.side || state.side || "p1");
        const who = e.kind === "entry" ? e.target : self ? "self" : "opponent",
          a = this.fighters[who];
        if (!a) {
          if ((e.retries || 0) < 8) {
            e.retries = (e.retries || 0) + 1;
            this.pending.unshift(e);
            this.time.delayedCall(100, () => this.playNext());
          } else this.playNext();
          return;
        }
        this.playing = true;
        if (e.kind === "form") {
          this.announce(
            `${(this.onField[who]?.name || state[who]?.name || "CASTFORM").toUpperCase()} transformed!`,
          );
          if (!this.reduced) {
            a.setTintFill(0xffffff);
            this.time.delayedCall(180, () => a.active && a.clearTint());
          }
          callbacks.current.onImpact(who);
          this.complete(this.reduced ? 180 : 650);
          return;
        }
        if (e.kind === "sub") {
          // The doll itself dropped in with the move's animation; here it is only announced, takes hits, and breaks.
          const base = who === "self" ? 336 : 216;
          const text = e.text || null;
          let lead = 0;
          if (e.phase === "start") {
            if (!isDoll(a)) showDoll(this, a, { back: who === "self", size: 192, baseY: base });
            this.subs[who] = true;
          } else if (e.phase === "hit") {
            lead = flashDoll(this, a, { reduced: this.reduced });
          } else if (e.phase === "end") {
            this.subs[who] = false;
            lead = breakDoll(this, a, { reduced: this.reduced });
          }
          if (text) this.announce(text);
          trace("sub", { who, phase: e.phase });
          ref.current.dataset.substitute = `${who}:${e.phase}`;
          this.complete(this.reduced ? 280 : Math.max(950, lead + 200));
          return;
        }
        if (e.kind === "entry" || e.kind === "switch") {
          this.hiddenMons[who] = false;
          // A substitute does not follow its Pokémon off the field: the doll is what gets recalled, and the new Pokémon
          // comes out in its place.
          const dollWas = isDoll(a),
            dollY = a.y;
          if (dollWas) hideDoll(this, a);
          this.subs[who] = false;
          // Draw the Pokémon this event is about (the state may already be on a later one).
          const named = e.details ? e.details.split(",")[0].trim() : null;
          const mon =
            named && state[who]
              ? {
                  ...state[who],
                  species: named,
                  form: undefined, // the event names its form ("Unown-B"), not the one now on the field
                  name: e.nick || named,
                  shiny: /shiny/i.test(e.details),
                }
              : state[who];
          this.onField[who] = { species: mon.species, name: mon.name || mon.species };
          this.fracNow[who] = mon.maxhp ? Math.max(0, Math.min(1, mon.hp / mon.maxhp)) : 1;
          // The new Pokémon's picture may still be loading: wait for it instead of showing the previous one.
          const back = who === "self";
          const wanted = spriteKey(spriteName(mon, true), { back, shiny: mon.shiny });
          const sheet = this.reduced ? null : entrySheet(mon, back);
          const needSprite = !this.textures.exists(wanted) && !this.failed?.has(wanted);
          const needSheet = sheet && !this.textures.exists(sheet) && !this.failed?.has(sheet);
          if ((needSprite || needSheet) && !e.waitedForSprite) {
            e.waitedForSprite = true;
            this.pending.unshift(e);
            if (needSprite) this.load.image(wanted, spriteUrl(spriteName(mon, true), { back, shiny: mon.shiny }));
            if (needSheet) queueEntrySheet(this, mon, back);
            const resume = () => {
              // A late loader completion must not end a move after the timeout already resumed play.
              if (!this.playing || this.pending[0] !== e) return;
              this.playing = false;
              this.playNext();
            };
            this.load.once("complete", resume);
            this.time.delayedCall(2500, resume);
            if (!this.load.isLoading()) this.load.start();
            return;
          }
          const wild = who === "opponent" && state.kind === "wild";
          const previous = this.departing[who];
          delete this.departing[who];
          // A fainted Pokémon's sprite sinks and fades; the next one sent out
          // reuses that image, so put it back where it belongs, with the new
          // Pokémon's own picture.
          // Stand where THIS Pokémon stands: the sprite object is reused, and a flier (Geodude, Pidgey) sits higher than
          // a walker (Sandshrew), so the previous Pokémon's height must not carry over.
          let prevY = a.y;
          {
            const id = spriteId(spriteName(mon)),
              offset = standOffset(spriteKey(spriteName(mon, true), { back: who === "self", shiny: mon.shiny }), id, who === "self"),
              baseY = who === "self" ? 336 : 216;
            prevY = a.y;
            a.homeY = baseY + (offset || 0) * 3;
            a.setY(a.homeY);
          }
          {
            const next = spriteKey(spriteName(mon, true), {
              back: who === "self",
              shiny: mon.shiny,
            });
            if (this.textures.exists(next) && a.texture.key !== next)
              a.setTexture(next, "gen3-frame");
            if (a.texture.key === next) {
              this.presented[who] = { key: next, id: state[who]?.id ?? mon.id, name: mon.name || mon.species };
            }
          }
          // The HUD follows the Pokémon: switch it to the one being sent out.
          trace("entry", { who, species: mon.species });
          callbacks.current.onImpact(who, "entry", null, e.statusAfter, e.kind === "switch" ? e : null);
          ref.current.dataset.recall = previous ? "true" : "false";
          // A Pokémon that fainted is not called back (it already sank away); only a chosen switch recalls.
          const wasFainted = !!this.fainted?.[who];
          this.fainted[who] = false;
          const recallDelay =
            previous && e.kind === "switch" && !wasFainted && !this.reduced ? 220 : 0;
          if (recallDelay) {
            const old = (dollWas ? this.add.image(a.x, dollY, dollKey(who === "self")) : this.add.image(a.x, prevY, previous.key, "gen3-frame"))
              .setOrigin(0.5, dollWas ? dollOriginY(who === "self") : 1)
              .setDisplaySize(192, 192)
              .setTint(0xf298b7);
            this.tweens.add({
              targets: old,
              scaleX: 0.1,
              scaleY: 0.1,
              alpha: 0,
              duration: 200,
              onComplete: () => old.destroy(),
            });
          }
          this.announce(
            wild
              ? `Wild ${mon.species.toUpperCase()} appeared!`
              : who === "self"
                ? `Go! ${(mon.name || mon.species).toUpperCase()}!`
                : `${mon.trainer || "Rival"} sent out\n${(mon.name || mon.species).toUpperCase()}!`,
          );
          ref.current.dataset.introduction = wild ? "wild" : "trainer";
          const reveal = () => {
            this.revealed.add(who);
            ref.current.dataset[
              `entry${who === "self" ? "Self" : "Opponent"}`
            ] = "ready";
            if (!a.active) return;
            // A move animation that finished a moment ago can put the sprite back where the previous Pokémon stood.
            this.tweens.killTweensOf(a);
            a.setY(a.homeY);
            const finalCue = e.finalMusicCue || (e.kind === "entry" ? finalOpponentCue(state) : null);
            if (who === "opponent" && finalCue && !this.game.registry.get("battle")?.ended) {
              startFinalMusic(finalCue);
            }
            playBattleEffect("se_ball_open");
            playCry(mon.species);
            if (this.reduced || wild) a.setDisplaySize(192, 192);
            a.setVisible(true).setAlpha(1);
            // The cartridge shows a pink-white silhouette that grows out of the ball, then fills in with color.
            if (!this.reduced && !wild) {
              a.setTint(0xf7b6d6);
              this.time.delayedCall(260, () => a.active && a.clearTint());
            }
            if (sheet) playEntryFrames(this, mon, a, sheet, back);
            if (!this.reduced && !wild) {
              growBattleSprite(this, a, 192, 220, 0.1);
            }
            if (mon.shiny) this.time.delayedCall(260, () => this.shinyStars(a, true));
          };
          // Cartridge-style send-out: the trainer winds up, throws on the arm-forward
          // frame, and the ball arcs up and drops where the Pokémon will stand and
          // bursts open; the trainer then walks off while the Pokémon appears.
          let trainer = e.kind === "entry" ? this.trainerSprites?.[who] : null;
          const mine = who === "self";
          // Every send-out of a trainer's Pokémon is thrown, like the first one: the trainer slides back in, winds up
          // and throws the next ball (after a faint or a switch), not only at the start of the battle.
          let slide = 0;
          if (!trainer && who === "opponent" && /^(trainer|friend|simulated-friend)$/.test(state.kind || "") && !this.reduced && this.textures.exists("trainer-front")) {
            trainer = this.add
              .sprite(870, 216, "trainer-front", 0)
              .setOrigin(0.5, 1)
              .setDisplaySize(192, 192)
              .setDepth(5);
            this.trainerSprites[who] = trainer;
            slide = 380;
            this.tweens.add({ targets: trainer, x: 528, duration: slide, ease: "Cubic.easeOut" });
          }
          // Measured from the cartridge: the trainer winds up and starts sliding off at once, the arm swings through
          // about 0.2 s later and the ball leaves the hand while the trainer is still half on screen.
          const release = mine ? 200 : 220, // when the ball leaves the hand
            leave = 0; // the trainer starts sliding away immediately
          const trainerLead =
            trainer && !this.reduced && !wild ? (mine ? 550 : 360) : 0;
          // When the next event may start: after the ball lands, the Pokémon pops out and its cry plays.
          const frameTime = this.reduced ? 0 : entryLength(this, mon, back);
          let settle = null;
          if (this.reduced || wild) reveal();
          else {
            a.setVisible(false);
            const launch = recallDelay + slide + (trainer ? release : 0);
            this.time.delayedCall(launch, () =>
              playBattleEffect("se_ball_throw"),
            );
            if (trainer) {
              ref.current.dataset.trainerSendout = who;
              // Every beat is measured from the same start as the ball (after any recall), so the arm,
              // the ball and the sound always line up.
              if (mine)
                for (const [frame, at] of [
                  [1, 0],
                  [2, release],
                  [3, release + 150],
                ])
                  this.time.delayedCall(
                    recallDelay + slide + at,
                    () => trainer.active && trainer.setFrame(frame),
                  );
              this.tweens.add({
                targets: trainer,
                x: mine ? -110 : 830,
                delay: recallDelay + slide + leave,
                duration: 480,
                ease: "Quad.easeIn",
                onComplete: () => {
                  trainer.destroy();
                  delete this.trainerSprites[who];
                  delete this.trainerStanding[who];
                },
              });
            }
            let startX = trainer ? (mine ? 291 : 495) : mine ? -30 : 750,
              startY = trainer ? (mine ? 231 : 130) : 280;
            const endX = a.x + (mine ? 24 : -10),
              endY = a.y - 26;
            const handDx = startX - (trainer ? trainer.x : 0),
              handDy = startY - (trainer ? trainer.y : 0);
            const ball = addBattleBall(this, startX, startY, "poke-ball").setDepth(6).setAlpha(0);
            // The cartridge ball goes only a little up (the hand is already high), then falls like a dropped ball onto the
            // spot where the Pokémon will stand, turning slowly as it drops.
            const flight = 380;
            this.tweens.addCounter({
              from: 0,
              to: 1,
              delay: launch,
              duration: flight,
              onStart: () => {
                // The ball leaves from wherever the hand is now, since the trainer is already sliding off.
                if (trainer?.active) {
                  startX = trainer.x + handDx;
                  startY = trainer.y + handDy;
                }
                ball.setPosition(startX, startY).setAlpha(1);
              },
              onUpdate: (t) => {
                const f = t.getValue(),
                  kick = -(endY - startY) * 1.1;
                ball.setPosition(
                  startX + (endX - startX) * f,
                  // Constant gravity with a small upward push: peaks early (about a quarter of the way), then speeds up.
                  startY + (endY - startY - kick) * f * f + kick * f,
                );
                ball.setAngle(f * 270);
              },
              onComplete: () => {
                ball.destroy();
                reveal();
              },
            });
            settle = launch + flight + Math.max(mon.shiny ? 1100 : 560, frameTime);
          }
          this.time.delayedCall(this.reduced ? 120 : 60, () => a.active && a.homeY !== undefined && a.setY(a.homeY));
          if (e.kind === "switch" && who === "self") this.presentedSwitchReceipt = { id: e.id, nick: e.nick, species: mon.species };
          this.complete(
            this.reduced
              ? 250
              : (settle ??
                  Math.max(mon.shiny ? 1750 : 1100, frameTime) + recallDelay + slide + trainerLead),
          );
          return;
        }
        if (e.kind === "faint") {
          const faintHandoff = who === "opponent" && useFaintHandoff(state.kind, e, this.pending[0], playbackPreferences(gamePreferences(), fixedMatchPacing(state)), this.reduced);
          this.fainted[who] = true;
          if(who==="opponent"&&state.pyramidWild&&state.pyramidCapture){
            this.hiddenMons[who]=false;
            if(isDoll(a))hideDoll(this,a);
            this.subs[who]=false;
            this.tweens.killTweensOf(a);
            a.setVisible(true).setAlpha(1).setTint(0xcdd1d8);
            if(a.homeY!==undefined)a.setY(a.homeY);
            ref.current.dataset.pyramidRecruitVisible="true";
            this.pyramidPhase("weakened");
            this.announce(`${(this.onField[who]?.name||state[who]?.name||state[who]?.species||"The Pokémon").toUpperCase()}\nis weakened!`);
            trace("faint",{who,faintHandoff:false,pyramidWeakened:true});
            callbacks.current.onImpact(who,"faint");
            playCry(this.onField[who]?.species||state[who]?.species||"");
            if(!this.reduced)this.tweens.add({targets:a,x:a.x+7,yoyo:true,repeat:1,duration:85,ease:"Sine.easeInOut"});
            this.complete(this.reduced?180:380);
            return;
          }
          if(who==="opponent"&&state.pyramidWild){ref.current.dataset.pyramidRecruitVisible="false";this.pyramidPhase("fainted");}
          this.hiddenMons[who] = false;
          if (isDoll(a)) hideDoll(this, a);
          this.subs[who] = false;
          a.setAlpha(1);
          playBattleEffect("se_faint");
          this.announce(
            `${(this.onField[who]?.name || state[who]?.name || state[who]?.species || "The Pokémon").toUpperCase()}\nfainted!`,
            faintHandoff,
          );
          trace("faint", { who, faintHandoff });
          callbacks.current.onImpact(who, "faint");
          playCry(this.onField[who]?.species || state[who]?.species || "");
          if (!this.reduced)
            this.tweens.add({
              targets: a,
              y: a.y + 120,
              alpha: 0,
              duration: FAINT_ANIMATION_MS,
              onComplete: () => a.setVisible(false),
            });
          else a.setVisible(false);
          // Let the Pokémon finish sinking and its "fainted!" line show before anything else starts.
          this.complete(this.reduced ? 200 : FAINT_PAUSE_MS - (faintHandoff ? FAINT_HANDOFF_SAVINGS_MS : 0));
          return;
        }
        const targetSide =
            e.target === (e.side || state.side || "p1") ? "self" : "opponent",
          target = this.fighters[targetSide];
        if (!target) {
          this.complete(50);
          return;
        }
        // Later hits retain the move text, except after an interleaved
        // activation; then restore the attack announcement.
        if (e.kind === "moveAnnounce" || (!e.announced && (!e.repeat || e.repeat === 1)) || e.announceRepeat)
          this.announce(
            `${self || state.spectator ? "" : "Foe "}${(this.onField[who]?.name || state[who]?.name || state[who]?.species || "Pokémon").toUpperCase()}${e.delayed ? ` took the\n${e.move.toUpperCase()} attack!` : e.bideRelease ? " unleashed\nits BIDE!" : ` used\n${e.move.toUpperCase()}!`}`,
          );
        if (e.kind === "moveAnnounce") { this.complete(0); return; }
        // A failed pre-hit attempt still needs its own narration, not an attack animation.
        if (e.still && !e.preparing && !e.damage && !e.dollDrop) {
          if (e.miss) {
            // Queue the result so the attempt's text finishes typing before it is replaced.
            this.pending.unshift({ kind: "message", text: e.failure || "The attack missed!" });
          }
          this.complete(this.reduced ? 150 : 250);
          return;
        }
        callbacks.current.onMoveCue?.({side:who,slot:0,tSide:targetSide,tSlot:0,move:e.move,damage:!!e.damage,miss:!!e.miss,preparing:!!e.preparing});
        playMoveEffect(e.move, e.miss);
        ref.current.dataset.animation = e.move;
        ref.current.dataset.animationCount = String(
          Number(ref.current.dataset.animationCount || 0) + 1,
        );
        const origin = { x: a.x, y: a.y },
          targetOrigin = { x: target.x, y: target.y };
        const plan = this.animateMove(e, a, target, self);
        // The doll stands on the ground line, not where the Pokémon it replaced stood.
        if (e.dollDrop && isDoll(a)) origin.y = a.homeY;
        this.time.delayedCall(plan.impact, () => {
          if (e.miss) return;
          if (e.damage) {
            trace("hit", { side: targetSide, frac: e.drain?.frac });
            // A hit the substitute took leaves the HP bar alone.
            if (!e.absorbed) callbacks.current.onImpact(targetSide, "hit", e.drain?.frac);
            // Most cartridge scripts shake the target themselves.
            if (!this.reduced && !plan.shakes)
              this.tweens.add({
                targets: target,
                x: target.x + 6,
                duration: 50,
                yoyo: true,
                repeat: 2,
              });
          }
        });
        this.time.delayedCall(plan.duration, () => {
          a.setPosition(origin.x, origin.y);
          if (target.active && target !== a) {
            this.tweens.killTweensOf(target);
            target.setPosition(targetOrigin.x, targetOrigin.y);
          }
          if (e.miss) {
            this.announce(e.failure || "The attack missed!");
            this.complete(this.reduced ? 300 : 880);
          } else {
            // Wait for the hit's HP bar to finish draining before the next thing (the foe's move, a faint) starts.
            const wait = this.drainWait(e, plan);
            if (wait > 0) this.complete(wait);
            else {
              this.playing = false;
              this.playNext();
            }
          }
        });
      }
      // Milliseconds still needed for the HP bar to empty after the move's animation ends. The bar moves one step per
      // video frame (59.7 a second): one bar pixel (48 in all) for a Pokémon under 48 HP, one HP otherwise.
      drainWait(e, plan) {
        const d = e.drain;
        if (!d) return 0;
        const state = this.game.registry.get("battle"),
          max = state?.[d.side]?.maxhp || 48,
          from = this.fracNow[d.side] ?? 1,
          to = Math.max(0, Math.min(1, d.frac));
        this.fracNow[d.side] = to;
        const change = Math.abs(from - to);
        if (this.reduced || !change) return 0;
        const frames = max < 48 ? change * 48 : change * max,
          ms = Math.min(3500, (frames / 59.7275) * 1000);
        // The bar starts at the moment of impact.
        return Math.max(0, plan.impact + ms - plan.duration) + 120;
      }
      // Redraw the field from the battle state, but never in the middle of playing events: the state is already on the
      // next Pokémon then, and drawing it would pop it in early. Wait until the events are done.
      repaint() {
        const state = this.game.registry.get("battle");
        const unplayed = (state?.events || []).some(
          (e) => e.id > this.lastEventId && ["move", "switch", "faint", "message", "form", "sub", "-heal", "-damage"].includes(e.kind),
        );
        if(this.capturing)return;
        if(state?.pyramidWild&&state.ended&&this.pyramidRevealed&&!unplayed&&!this.playing){
          // Once returned, the arena owns the continuous visual state: an
          // unrelated snapshot cannot reset its alpha/position or erase a ball.
          if(!state.pyramidCapture&&this.pyramidRecruitPhase==="available")this.leavePyramidRecruit();
          return;
        }
        if (unplayed || this.pending?.length || this.playing) {
          this.repaintAfter = true;
          return;
        }
        this.paint();
      }
      // Once the events are done, the doll is up exactly when the battle state says (a doll the events missed is put right).
      syncDolls(state) {
        for (const side of ["self", "opponent"]) {
          const a = this.fighters[side],
            mon = state?.[side];
          if (!a?.active || !mon || this.fainted?.[side]) continue;
          const up = !!mon.sub;
          this.subs[side] = up;
          if (up && !isDoll(a)) showDoll(this, a, { back: side === "self", size: 192, baseY: side === "self" ? 336 : 216 });
          else if (!up && isDoll(a)) hideDoll(this, a);
        }
        this.markDolls();
      }
      // After the last event: redraw only if what is on stage is not what the state says (nothing was sent out for it).
      settlePaint() {
        if (!this.repaintAfter) return;
        this.repaintAfter = false;
        const state = this.game.registry.get("battle");
        const stale = ["self", "opponent"].some((side) => {
          const mon = state?.[side],
            shown = this.presented?.[side];
          if (!mon) return false;
          const key = spriteKey(spriteName(mon, true), { back: side === "self", shiny: mon.shiny });
          return !shown || shown.key !== key || shown.id !== mon.id;
        });
        if (stale) this.paint();
      }
      paint() {
        this.painted = true;
        this.tweens.killAll();
        this.children.removeAll();
        this.fighters = {};
        const state = this.game.registry.get("battle"),
          field = this.textures.get("emerald-field");
        if (!field.has("viewport")) field.add("viewport", 0, 0, 0, 240, 112);
        this.add
          .image(0, 0, "emerald-field", "viewport")
          .setOrigin(0, 0)
          .setDisplaySize(720, 336)
          .texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
        let missing = false;
        for (const [mon, back, x, y] of [
          [state?.opponent, false, 528, 216],
          [state?.self, true, 216, 336],
        ]) {
          if (!mon) continue;
          const key = spriteKey(spriteName(mon, true), { back, shiny: mon.shiny });
          const side = back ? "self" : "opponent",
            prior = this.presented?.[side];
          if (
            prior &&
            (prior.id !== mon.id ||
              (prior.key !== key &&
                !(
                  prior.key.includes("/castform") && key.includes("/castform")
                )))
          )
            this.departing[side] = prior;
          this.presented[side] = {
            key,
            id: mon.id,
            name: mon.name || mon.species,
          };
          // Who is on the field as the events play (the battle state may already be on a later Pokémon).
          if (!this.onField[side] || (!this.pending?.length && !this.playing)) {
            this.onField[side] = { species: mon.species, name: mon.name || mon.species };
            this.fracNow[side] = mon.maxhp ? Math.max(0, Math.min(1, mon.hp / mon.maxhp)) : 1;
          }
          if (!this.textures.exists(key)) {
            if (!this.failed.has(key)) missing = true;
            continue;
          }
          const texture = this.textures.get(key);
          if (!texture.has("gen3-frame"))
            texture.add("gen3-frame", 0, ...battleFrame(texture.key));
          const id = spriteId(spriteName(mon));
          const offset = standOffset(key, id, back);
          // Whose doll is up: as the events say while they play, otherwise as the battle state says.
          if (this.subs[side] === undefined || (!this.pending?.length && !this.playing)) this.subs[side] = !!mon.sub;
          const image = this.add
            .image(x, y + (offset || 0) * 3, key, "gen3-frame")
            .setOrigin(0.5, 1)
            .setDisplaySize(192, 192);
          image.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
          image.homeY = image.y;
          if (this.subs[side]) showDoll(this, image, { back, size: 192, baseY: y });
          if (this.hiddenMons?.[back ? "self" : "opponent"]) image.setAlpha(0);
          this.fighters[back ? "self" : "opponent"] = image;
          if(side==="opponent"&&state?.pyramidWild&&state.ended&&!this.playing&&!this.pending?.length){
            image.setVisible(!!(state.pyramidCapture&&(this.pyramidRevealed||["weakened","victory"].includes(this.pyramidRecruitPhase))));
            if(image.visible)image.setTint(0xcdd1d8);
            ref.current.dataset.pyramidRecruitVisible=String(image.visible);
          }
          if (this.intro && !this.revealed.has(side)) {
            image.setVisible(false);
            ref.current.dataset[
              `entry${side === "self" ? "Self" : "Opponent"}`
            ] = "pending";
          }
        }
        for (const who of ["self", "opponent"]) {
          if (!this.trainerStanding?.[who]) continue;
          this.trainerSprites[who] = this.add
            .sprite(
              who === "self" ? 216 : 528,
              who === "self" ? 336 : 216,
              who === "self" ? "trainer-back" : "trainer-front",
              0,
            )
            .setOrigin(0.5, 1)
            .setDisplaySize(192, 192)
            .setDepth(5);
        }
        if (missing && !this.load.isLoading()) {
          this.queue(state);
          this.load.start();
        }
      }
    }
    callbacks.current.onPresentationChange(true);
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
    // FIT only re-measures on window resizes. On a cold start (or when a
    // battle is resumed) the container is still settling after the game
    // boots, which left black bars; follow the container itself instead.
    const refit = () => {
      if (gameRef.current === game && game.scale) game.scale.refresh();
    };
    const disposeRecovery = installBattleCanvasRecovery(game, ref.current, refit, () => gameRef.current === game);
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(refit) : null;
    observer?.observe(ref.current);
    const timers = [60, 250, 800, 2000].map((ms) => setTimeout(refit, ms));
    window.addEventListener("orientationchange", refit);
    window.addEventListener("resize", refit);
    window.visualViewport?.addEventListener("resize", refit);
    return () => {
      // Game destruction completes on a later frame. Detach global capture listeners now,
      // before a new Hunt battlefield can accept a ball throw.
      for (const scene of game.scene.scenes) {
        if (scene.catchListener) window.removeEventListener("rivals:throw-ball", scene.catchListener);
      }
      disposeRecovery();
      observer?.disconnect();
      timers.forEach(clearTimeout);
      window.removeEventListener("orientationchange", refit);
      window.removeEventListener("resize", refit);
      window.visualViewport?.removeEventListener("resize", refit);
      stopBattleAudio();
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);
  useEffect(() => {
    const g = gameRef.current;
    if (g) {
      g.registry.set("battle", battle);
      g.events.emit("snapshot");
    }
  }, [
    battle?.self?.id,
    battle?.opponent?.id,
    battle?.self?.species,
    battle?.opponent?.species,
    battle?.self?.shiny,
    battle?.opponent?.shiny,
    battle?.pyramidCapture,
  ]);
  useEffect(() => {
    const g = gameRef.current;
    if (g) {
      g.registry.set("battle", battle);
      g.events.emit("battle-events");
    }
  }, [battle?.events?.at(-1)?.id, battle?.ended]);
  useEffect(() => {
    if (!battle?.ended) {
      // Restore an already visible final opponent without replaying a send-out.
      const cue = !(playIntro && battle?.turn === 1) && finalOpponentCue(battle);
      setBattleMusic(battle?.kind === "wild" ? "wild" : "trainer", {
        championFinal: cue === "champion",
        gymFinal: cue === "gym",
      });
    }
  }, [battle?.kind, battle?.ended]);
  return (
    <div
      className="battle-canvas"
      ref={ref}
      data-environment={battle?.environment?.background || "tall-grass"}
      data-entry-self={playIntro && battle?.turn === 1 && !skipInitialSelfEntry ? "pending" : undefined}
      data-entry-opponent={
        playIntro && battle?.turn === 1 ? "pending" : undefined
      }
      aria-label="Battle arena with attacker and target animations"
    />
  );
}
