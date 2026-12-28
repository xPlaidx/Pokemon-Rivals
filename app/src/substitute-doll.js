// The SUBSTITUTE doll on the Phaser battle field (single and double battles share it).
//
// On the cartridge a Pokémon that makes a substitute is replaced on screen by the doll: it drops in from above and
// bounces (AnimTask_MonToSubstituteDoll, replayed here frame by frame), stays while the substitute is up, and goes away
// with the Pokémon when it is recalled. We keep the one fighter image the arena already has and swap its picture, so every
// move animation, shake and recall that works on a Pokémon works on the doll too.
//
// The doll pictures are pret/pokeemerald graphics/battle_anims/sprites/substitute.png (foe) and substitute_back.png
// (player), 64 x 64 with the first palette colour made transparent (public/emerald/battle/substitute/).
// Breaking and hit-flash timings are not measured from the cartridge; see the notes in the PR.
import Phaser from "phaser";
import { playBattleEffect } from "./battle-audio";

export const DOLL_FRAME = 64; // the cartridge picture is 64 x 64
// The doll's last pixel row is 47 (foe) or 46 (player), so its origin sits just below that to stand on the ground line.
export const dollOriginY = (back) => (back ? 47 : 48) / 64;
const FRAME_MS = 1000 / 59.7275;
const GBA_PX = (size) => size / DOLL_FRAME; // field pixels per GBA pixel for a fighter drawn `size` wide

export const dollKey = (back) => `substitute-doll-${back ? "back" : "front"}`;
export function loadDollArt(scene) {
  const base = import.meta.env.BASE_URL;
  scene.load.image(dollKey(false), `${base}emerald/battle/substitute/front.png`);
  scene.load.image(dollKey(true), `${base}emerald/battle/substitute/back.png`);
}

// Height of the doll above its spot on each frame of AnimTask_MonToSubstituteDoll, in GBA pixels: it falls from 200 px up
// with a growing speed, hits the ground, hops up on a bounce, and drops again.
export function dropCurve() {
  const out = [];
  let y = -200,
    v = 0,
    stage = 1;
  for (let guard = 0; guard < 400; guard++) {
    if (stage === 1) {
      v += 112;
      y = Math.min(0, y + (v >> 8));
      if (y === 0) {
        v -= 0x800;
        stage = 2;
      }
    } else if (stage === 2) {
      v = Math.max(0, v - 112);
      y -= v >> 8;
      if (v === 0) stage = 3;
    } else {
      v += 112;
      y = Math.min(0, y + (v >> 8));
      if (y === 0) {
        out.push(y);
        break;
      }
    }
    out.push(y);
  }
  return out;
}
export const DROP = dropCurve();
// The frame the doll first touches the ground and the frame it settles for good.
export const LAND_FRAME = DROP.findIndex((y) => y === 0);
export const DROP_MS = Math.round(DROP.length * FRAME_MS);
export const LAND_MS = Math.round(LAND_FRAME * FRAME_MS);

export const isDoll = (sprite) => !!sprite?.doll;

// Swap the Pokémon's picture for the doll, standing on `baseY` (the ground line of its spot, without the Pokémon's own
// stand offset). Returns false when the doll picture is not loaded.
export function showDoll(scene, sprite, { back, size, baseY }) {
  if (!sprite?.active || !scene.textures.exists(dollKey(back))) return false;
  if (!sprite.doll)
    sprite.mon = { key: sprite.texture.key, frame: sprite.frame.name, homeY: sprite.homeY, y: sprite.y };
  scene.textures.get(dollKey(back)).setFilter(Phaser.Textures.FilterMode.NEAREST);
  sprite.doll = { back, size, baseY };
  sprite.aimY = (size / DOLL_FRAME) * 16; // the middle of the doll's body, for effects aimed at it
  sprite.setTexture(dollKey(back)).setOrigin(0.5, dollOriginY(back)).setDisplaySize(size, size);
  sprite.homeY = baseY;
  sprite.setY(baseY);
  return true;
}
// Bring the Pokémon's own picture back, with no animation (a recall, a faint, a repaint).
export function hideDoll(scene, sprite) {
  if (!sprite?.doll) return false;
  const { size } = sprite.doll,
    mon = sprite.mon;
  sprite.doll = null;
  sprite.mon = null;
  sprite.aimY = undefined;
  if (!sprite.active) return true;
  if (mon && scene.textures.exists(mon.key)) sprite.setTexture(mon.key, mon.frame);
  sprite.setOrigin(0.5, 1).setDisplaySize(size, size);
  if (mon) {
    sprite.homeY = mon.homeY;
    sprite.setY(mon.homeY);
  }
  return true;
}

// The doll drops in where the Pokémon was. Resolves the timing the move animation reports: `impact` is when it first lands
// (the HP cost of the move drains then) and `duration` when it has stopped bouncing.
export function dropDoll(scene, sprite, { back, size, baseY, reduced }) {
  if (!showDoll(scene, sprite, { back, size, baseY })) return { impact: 120, duration: 400 };
  if (reduced) return { impact: 120, duration: 450 };
  const px = GBA_PX(size);
  sprite.setY(baseY + DROP[0] * px);
  let last = -1;
  scene.tweens.addCounter({
    from: 0,
    to: DROP.length - 1,
    duration: DROP_MS,
    onUpdate: (t) => {
      if (!sprite.active || !sprite.doll) return;
      const f = Math.min(DROP.length - 1, Math.floor(t.getValue()));
      if (f === last) return;
      // Each touch of the ground makes the bubble sound, as on the cartridge.
      if ((f === LAND_FRAME || f === DROP.length - 1) && last !== f) playBattleEffect("se_m_bubble");
      last = f;
      sprite.setY(baseY + DROP[f] * px);
    },
    onComplete: () => sprite.active && sprite.doll && sprite.setY(baseY),
  });
  return { impact: LAND_MS, duration: DROP_MS + 120 };
}

// The doll takes a hit: it blinks, on top of whatever shake the move's own animation gave it.
export function flashDoll(scene, sprite, { reduced } = {}) {
  if (!sprite?.active || reduced) return 120;
  scene.tweens.add({ targets: sprite, alpha: 0.2, duration: 60, yoyo: true, repeat: 2 });
  return 420;
}

// The substitute broke: the doll blinks out and the Pokémon is back where it stood, popping in the way a send-out does.
export function breakDoll(scene, sprite, { reduced } = {}) {
  if (!sprite?.doll) return 0;
  const { size, back } = sprite.doll;
  if (reduced || !sprite.active) {
    hideDoll(scene, sprite);
    sprite.setAlpha?.(1);
    return 120;
  }
  const dead = scene.add
    .image(sprite.x, sprite.y, sprite.texture.key)
    .setOrigin(0.5, dollOriginY(back))
    .setDisplaySize(size, size)
    .setDepth(sprite.depth + 1);
  dead.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  scene.tweens.add({ targets: dead, alpha: 0, duration: 70, yoyo: true, repeat: 2 });
  scene.tweens.add({
    targets: dead,
    scaleY: 0.1,
    scaleX: dead.scaleX * 1.25,
    alpha: 0,
    delay: 420,
    duration: 180,
    onComplete: () => dead.destroy(),
  });
  sprite.setVisible(false);
  hideDoll(scene, sprite);
  sprite.setAlpha(1).setVisible(false);
  scene.time.delayedCall(600, () => {
    if (!sprite.active) return;
    sprite.setVisible(true).setTint(0xf7b6d6);
    const grown = sprite.scaleX;
    sprite.setScale(grown * 0.15);
    scene.tweens.add({ targets: sprite, scaleX: grown, scaleY: grown, duration: 220 });
    scene.time.delayedCall(260, () => sprite.active && sprite.clearTint());
  });
  return 600 + 480;
}
