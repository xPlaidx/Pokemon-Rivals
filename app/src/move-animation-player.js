// Plays one entry of src/move-animation-data.json (built from the cartridge
// scripts by scripts/build-move-animations.mjs) on the Phaser battle scene.
//
// Times in the data are GBA frames and positions are GBA pixels; the arena is
// the 240px battlefield drawn three times larger, so both convert directly.
import data from "./move-animation-data.json";
import gen4 from "./move-animation-gen4.json";

export const FRAME = 1000 / 59.7275;
export const MOVE_BACKGROUNDS = data.backgrounds;
const PX = 3;
const CENTER = 96; // a fighter image is 192px tall with its origin at the feet
const TAU = Math.PI * 2;
const lerp = (a, b, u) => a + (b - a) * u;
const clamp = (v) => Math.max(0, Math.min(1, v));
const tri = (u) => (u <= 1 ? u : Math.max(0, 2 - u));
const hex = ([r, g, b]) => (r << 16) | (g << 8) | b;

function frameAt(table, f) {
  const [list, loop] = table;
  let total = 0;
  for (const item of list) total += item[1];
  let at = loop ? f % total : Math.min(f, total - 0.001);
  for (const item of list) {
    if (at < item[1]) return item;
    at -= item[1];
  }
  return list[list.length - 1];
}
function affineAt(table, f) {
  const [keys, loop] = table;
  const end = keys[keys.length - 1][0];
  const at = loop && end ? f % end : Math.min(f, end);
  for (let i = keys.length - 1; i >= 0; i--)
    if (at >= keys[i][0]) {
      const a = keys[i],
        b = keys[i + 1];
      if (!b || b[0] === a[0]) return a;
      const u = (at - a[0]) / (b[0] - a[0]);
      return [
        at,
        lerp(a[1], b[1], u),
        lerp(a[2], b[2], u),
        lerp(a[3], b[3], u),
      ];
    }
  return keys[0];
}

// Stand-in motions for tasks that reshape the Pokémon sprite on the cartridge.
const SHAPES = {
  pulse: (u) => ({
    sx: 1 + 0.25 * Math.sin(Math.PI * u),
    sy: 1 + 0.25 * Math.sin(Math.PI * u),
  }),
  stretch: (u) => ({
    sx: 1 - 0.15 * Math.sin(Math.PI * u),
    sy: 1 + 0.3 * Math.sin(Math.PI * u),
  }),
  squash: (u) => ({
    sx: 1 + 0.2 * Math.sin(Math.PI * u),
    sy: 1 - 0.3 * Math.sin(Math.PI * u),
  }),
  shrink: (u) => {
    const k = 1 - 0.6 * Math.min(1, Math.sin(Math.PI * u) * 2.5);
    return { sx: k, sy: k };
  },
  melt: (u) => ({
    sy: 1 - 0.75 * Math.sin(Math.PI * u),
    sx: 1 + 0.15 * Math.sin(Math.PI * u),
  }),
  warp: (u) => ({
    sx: 1 - 0.8 * Math.sin(Math.PI * u),
    sy: 1 + 0.4 * Math.sin(Math.PI * u),
  }),
  // Two see-through copies drift apart and back (Double Team, Night Shade).
  blur: (u) => ({ clone: 28 * Math.sin(Math.PI * u) }),
  thrashx: (u, f) => ({
    x: Math.sin((f / 10) * TAU) * 16 * Math.sin(Math.PI * u),
  }),
  thrashy: (u, f) => ({
    y: Math.sin((f / 10) * TAU) * 12 * Math.sin(Math.PI * u),
  }),
  waver: (u, f) => ({ x: Math.sin((f / 24) * TAU) * 8 }),
  charge: (u, f, dir) => ({ x: dir * 24 * Math.sin(Math.PI * u) }),
  zip: (u) => ({ sx: 1 - 0.9 * u, alpha: 1 - u, stay: { alpha: 0 } }),
  rise: (u) => ({ stay: { y: 0, alpha: 1 }, y: 30 * (1 - u), alpha: 1 }),
};

export function entryFor(move, damage) {
  const id = String(move || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  if (data.moves[id]) return data.moves[id];
  // Gen 4 moves (and Gen 1-3 moves no Kanto Pokémon learn): composed from Platinum timing.
  if (gen4.moves[id]) return gen4.moves[id];
  // Not covered at all: a plain hit, or a short hop for a status move.
  return damage
    ? {
        script: null,
        kind: "contact",
        impact: 300,
        duration: 800,
        steps: [
          { t: 6, m: "lunge", w: 0, x: 24, d: 6 },
          { t: 18, s: "impact_32x32", l: 8, p: [1, 0, 0] },
        ],
      }
    : {
        script: null,
        kind: "status",
        impact: 300,
        duration: 800,
        steps: [{ t: 7, m: "hop", w: 0, n: 2, d: 13 }],
      };
}

export function playMoveAnimation(
  scene,
  entry,
  {
    attacker,
    target,
    self,
    miss = false,
    prepare = false,
    ghost = false,
    vanish = false, // leave the user hidden afterwards (Fly, Dig: first turn)
    reveal = false, // the user starts hidden and returns at the end
    aim = null, // the way from the user toward the target ({ x, y }, unit length): the three-way field is not just left and right
    hurt = false, // the target is hit: it gets the cartridge's shake at the moment of impact if the move has none of its own
  },
) {
  // The field is 336 tall for single and double battles; the three-way field is taller.
  const FH = Number(scene.game?.config?.height) || 336;
  const charge = prepare && entry.prepare;
  const version = ghost && entry.ghost ? entry.ghost : entry;
  let steps = charge ? entry.prepare.steps : version.steps;
  let duration = charge ? entry.prepare.duration : version.duration;
  let impact = charge ? duration : version.impact;
  // Keep the wind-up and any outgoing projectiles on a miss, but stop
  // projectiles before they reach the target and never show an impact.
  if (miss) {
    duration = Math.min(duration, 800);
    const cutoff = Math.max(18, Math.round(entry.impact / FRAME));
    const outgoing = steps.filter(
      (s) => s.s && s.p?.[0] === 0 && s.q?.[0] === 1 && s.d > 0 && !s.hide && !s.show,
    );
    const fitFlight = (s, t) => {
      const life = Math.floor(Math.min(s.l, (s.h || 0) + s.d * 0.8, (duration - 20) / FRAME - t));
      return life > 0 ? [{ ...s, t, l: life }] : [];
    };
    let flights = outgoing.filter((s) => s.t <= cutoff).flatMap((s) => fitFlight(s, s.t));
    if (!flights.length && outgoing.length) {
      // Some long scripts don't launch until after the miss playback ends.
      // Move only the first burst forward, keeping its relative timing and sprite art.
      const launch = Math.min(...outgoing.map((s) => s.t));
      flights = outgoing
        .filter((s) => s.t <= launch + 10)
        .flatMap((s) => fitFlight(s, 4 + s.t - launch));
    }
    // The 800 ms miss budget can end before a long cartridge wind-up starts
    // (Waterfall, Super Fang, Reversal, Spark, Payback and Trump Card).
    // Bring that first attempt forward rather than scheduling it after cleanup.
    let motions = steps.filter((s) => s.t <= cutoff && s.m && s.w === 0 &&
      ["lunge", "hop", "windup", "jab", "bow"].includes(s.m));
    const early = (duration - 160) / FRAME;
    if (motions.length && !motions.some(s => s.t < early)) {
      const start = Math.min(...motions.map(s => s.t));
      motions = motions.map(s => ({ ...s, t: 4 + s.t - start }));
    }
    steps = [...motions.filter(s => s.t < early), ...flights];
    if (!steps.length) {
      steps = [{ t: 1, m: entry.kind === "contact" ? "lunge" : "pulse", w: 0, x: 8, d: 12 }];
    }
    impact = Math.min(impact, 300);
  }
  const d = self ? 1 : -1;
  // Lunges, jabs, slides and wind-ups travel along this vector: sideways on the usual field, and straight up, down or diagonally
  // on the three-way one (a foe at the top lunges down toward you, you lunge up toward a foe).
  const ax = aim ? aim.x : d,
    ay = aim ? aim.y : 0;
  // A move aimed at the user itself has one sprite in both roles.
  const same = attacker === target;
  const mons = same ? [attacker] : [attacker, target];
  const ix = (w) => (same ? 0 : w);
  const home = mons.map((m) => ({
    x: m.x,
    y: m.y,
    sx: m.scaleX,
    sy: m.scaleY,
    alpha: m.alpha,
    angle: m.angle,
    depth: m.depth,
    visible: m.visible,
    aim: m.aimY, // set for the Substitute doll, whose body sits lower than a Pokémon's
  }));
  // Persistent state per Pokémon (a slide stays until the script slides back).
  const stay = mons.map(() => ({ x: 0, y: 0, angle: 0, alpha: 1, tint: null }));
  const revealInScript = reveal && steps.some(step => step.show || (step.w === 0 && ["rise", "fade"].includes(step.m)));
  if (revealInScript && !steps.some(step => step.w === 0 && step.m === "rise")) stay[0].alpha = 0;
  const dirOf = (w) => (w === 0 ? ax : -ax);
  const dirY = (w) => (w === 0 ? ay : -ay);
  const center = (w) => ({ x: home[ix(w)].x, y: home[ix(w)].y - (home[ix(w)].aim ?? CENTER) });
  // Own clock, so the Battle speed setting scales sprites and timers alike.
  let clock = 0;
  const now = () => clock;
  const live = new Set(); // per-frame updaters; return false when finished
  const made = [];
  let done = false;

  const texture = scene.textures.exists("mv") ? scene.textures.get("mv") : null;
  const anchor = (p, mix, nx, mir) => {
    if (p[0] === 2)
      return { x: (mir && d < 0 ? 240 - p[1] : p[1]) * PX, y: p[2] * PX };
    let c = center(p[0]);
    if (mix) {
      const o = center(1 - p[0]);
      c = { x: lerp(c.x, o.x, mix), y: lerp(c.y, o.y, mix) };
    }
    return { x: c.x + p[1] * PX * (nx ? 1 : d), y: c.y + p[2] * PX };
  };

  function sprite(step) {
    if (!texture || !texture.has(`${step.s}:0`)) return;
    if (step.hide) stay[0].alpha = 0;
    const fx = scene.add
      .sprite(0, 0, "mv", `${step.s}:0`)
      .setDepth(6)
      .setScale(PX);
    made.push(fx);
    if (step.al) fx.setAlpha(step.al);
    // A light: the sheet's flat colour is only a mask on the cartridge.
    if (step.add) fx.setBlendMode("ADD").setTintFill(0xffffff);
    const P = anchor(step.p, step.mix, step.nx, step.mir);
    const Q = step.q ? anchor(step.q, step.mix, step.nx, step.mir) : null;
    const xs = step.p[0] === 2 ? (step.mir ? d : 1) : step.nx ? 1 : d;
    const frames =
      step.a1 !== undefined && self
        ? data.anims[step.a1]
        : step.a !== undefined
          ? data.anims[step.a]
          : null;
    const affine = step.k !== undefined ? data.affines[step.k] : null;
    const born = now();
    if (step.rot && Q)
      fx.setAngle((Math.atan2(Q.y - P.y, Q.x - P.x) * 180) / Math.PI + 90);
    const update = () => {
      const f = (now() - born) / FRAME;
      if (f >= step.l || done) {
        fx.destroy();
        if (step.show) stay[0].alpha = 1;
        return false;
      }
      const whole = f / step.l;
      let x = P.x,
        y = P.y,
        u = whole,
        after = f;
      if (Q) {
        const tt = Math.max(0, f - (step.h || 0)) / step.d;
        u = step.ret ? tri(tt) : Math.min(tt, step.over || 1);
        after = Math.max(0, f - (step.h || 0) - step.d * (step.ret ? 2 : 1));
        x = lerp(P.x, Q.x, u);
        y = lerp(P.y, Q.y, u);
        if (step.arc) y += Math.sin(Math.PI * clamp(u)) * step.arc * PX;
      }
      if (step.sin)
        y += Math.sin(TAU * (step.sin[1] * u + step.sin[2])) * step.sin[0] * PX;
      if (step.sx)
        x +=
          Math.sin(TAU * (step.sx[1] * u + step.sx[2])) * step.sx[0] * PX * xs;
      if (step.arcl) y += Math.sin(Math.PI * whole) * step.arcl * PX;
      if (step.orb) {
        const [r0, r1, turns, phase, squash] = step.orb;
        const r = lerp(r0, r1, whole) * PX,
          angle = TAU * (turns * whole + phase);
        x += Math.sin(angle) * r * xs;
        y += Math.cos(angle) * r * squash;
      }
      if (step.v) {
        x += step.v[0] * after * PX * xs;
        y += (step.v[1] * after + 0.5 * (step.gr || 0) * after * after) * PX;
      }
      if (step.tailv && Q) {
        x += step.tailv[0] * after * PX * xs;
        y += step.tailv[1] * after * PX;
      }
      fx.setPosition(x, y);
      let flip = !!step.fl;
      if (frames) {
        const item = frameAt(frames, f);
        if (texture.has(`${step.s}:${item[0]}`))
          fx.setFrame(`${step.s}:${item[0]}`);
        if (item[2]) flip = !flip;
      }
      fx.setFlipX(flip).setFlipY(!!step.vf);
      if (affine) {
        const key = affineAt(affine, f);
        fx.setScale(PX * key[1], PX * key[2]);
        if (!step.rot) fx.setAngle(key[3] * d);
      }
      if (step.spin) fx.setAngle(whole * 720);
      if (step.fo) fx.setVisible(Math.floor(f / step.fo) % 2 === 0);
      return true;
    };
    update();
    live.add(update);
  }

  // Each running effect adds an offset to the Pokémon for this frame.
  const effects = [[], []];
  const blank = () => ({ x: 0, y: 0, sx: 1, sy: 1, angle: 0, alpha: 1 });
  function mon(step) {
    const w = ix(step.w),
      dir = dirOf(w),
      born = now(),
      s = stay[w];
    const add = (fn, frames) =>
      effects[w].push((o) => {
        const f = (now() - born) / FRAME;
        if (f >= frames) {
          fn(o, frames, true);
          return false;
        }
        fn(o, f, false);
        return true;
      });
    const from = { x: s.x, y: s.y, angle: s.angle, alpha: s.alpha };
    switch (step.m) {
      case "lunge":
        return add(
          (o, f, end) => {
            if (end) return;
            const k = tri(f / step.d) * step.x * PX;
            o.x += k * dir;
            o.y += k * dirY(w);
          },
          step.d * 2,
        );
      case "dip":
        return add(
          (o, f, end) => !end && (o.y += tri(f / step.d) * step.y * PX),
          step.d * 2,
        );
      case "slide":
        return add((o, f) => {
          const u = clamp(f / Math.max(1, step.d));
          s.x = lerp(from.x, from.x + step.x * PX * dir, u);
          s.y = lerp(from.y, from.y + step.y * PX + step.x * PX * dirY(w), u);
        }, step.d);
      case "jab":
        return add(
          (o, f) => {
            const u = step.back
              ? tri(f / Math.max(1, step.d))
              : clamp(f / Math.max(1, step.d));
            s.x = lerp(from.x, from.x + step.x * PX * dir, u);
            s.y = lerp(from.y, from.y + step.y * PX + step.x * PX * dirY(w), u);
          },
          step.d * (step.back ? 2 : 1),
        );
      case "home":
        return add((o, f) => {
          const u = clamp(f / Math.max(1, step.d));
          s.x = lerp(from.x, 0, u);
          s.y = lerp(from.y, 0, u);
        }, step.d);
      case "windup":
        return add(
          (o, f) => {
            const back = step.x1 * PX,
              total = (step.x1 + step.x2) * PX;
            let k;
            if (f < step.d1) k = lerp(0, back, f / step.d1);
            else if (f < step.d1 + step.h) k = back;
            else k = lerp(back, total, clamp((f - step.d1 - step.h) / Math.max(1, step.d2)));
            s.x = from.x + k * dir;
            s.y = from.y + k * dirY(w);
          },
          step.d1 + step.h + step.d2,
        );
      case "bow": {
        const to = step.ph === 0 ? 14 * dir : step.ph === 2 ? 0 : from.angle;
        return add((o, f) => {
          s.angle = lerp(from.angle, to, clamp(f / 6));
          if (step.ph === 1) o.x += tri(f / 2) * 8 * PX * dir;
        }, 8);
      }
      case "tilt": {
        const to = step.mode === 1 ? 0 : step.deg * dir;
        return add(
          (o, f) => {
            const u = f / Math.max(1, step.d);
            s.angle =
              step.mode === 2
                ? lerp(from.angle, to, tri(u))
                : lerp(from.angle, to, clamp(u));
          },
          step.d * (step.mode === 2 ? 2 : 1),
        );
      }
      case "shake":
        return add(
          (o, f, end) => {
            if (end) return;
            const on = Math.floor(f / (step.dl + 1)) % 2 === 0 ? 1 : -1;
            o.x += on * step.x * PX * 0.75;
            o.y += on * step.y * PX * 0.75;
          },
          Math.max(1, step.n * (step.dl + 1)),
        );
      case "scale":
        return add((o, f, end) => {
          if (end) return;
          const u = tri(f / Math.max(1, step.d));
          o.sx *= lerp(1, step.kx, u);
          o.sy *= lerp(1, step.ky, u);
        }, step.d * 2);
      case "sway":
        return add((o, f, end) => {
          if (end) return;
          const v = Math.sin((f / step.d) * TAU) * step.amp * PX;
          if (step.v) o.y += v;
          else o.x += v * d;
        }, step.d * step.n);
      case "ellipse":
        return add((o, f, end) => {
          if (end) return;
          const a = (f / step.d) * TAU;
          o.x += Math.sin(a) * step.rx * PX * (step.abs ? 1 : d);
          o.y += (1 - Math.cos(a)) * -step.ry * PX;
        }, step.d * step.n);
      case "rock":
        return add(
          (o, f, end) =>
            !end && (o.angle += Math.sin((f / step.d) * TAU) * step.deg),
          step.d * step.n,
        );
      case "hop":
        return add(
          (o, f, end) =>
            !end &&
            (o.y -= Math.abs(Math.sin((f / step.d) * Math.PI)) * 14 * PX),
          step.d * step.n,
        );
      case "leave":
        return add(
          (o, f) =>
            (s.x =
              from.x + Math.sign(step.v || 1) * dir * -1 * f * 10 * PX * 0.5),
          30,
        );
      case "fade":
        return add(
          (o, f) =>
            (s.alpha = lerp(
              from.alpha,
              step.to,
              clamp(f / Math.max(1, step.d)),
            )),
          step.d,
        );
      case "sink":
        return add((o, f, end) => {
          const u = clamp(f / step.d);
          if (step.stay) {
            s.y = lerp(from.y, 30 * PX, u);
            s.alpha = lerp(from.alpha, 0, u);
          } else if (!end) {
            o.y += Math.sin(Math.PI * u) * 20 * PX;
            o.x += (Math.floor(f / 2) % 2 ? 2 : -2) * PX;
          }
        }, step.d);
      case "tint":
        s.tint = step.col ? hex(step.col) : null;
        return;
      case "flash":
        return add((o, f, end) => {
          s.fill = !end && Math.floor(f / 4) % 2 === 0 ? hex(step.col) : null;
        }, step.d);
      default: {
        const shape = SHAPES[step.m];
        if (!shape) return;
        return add((o, f, end) => {
          const r = shape(end ? 1 : f / step.d, f, dir);
          if (r.stay)
            Object.assign(s, {
              ...(r.stay.alpha !== undefined
                ? { alpha: end ? r.stay.alpha : s.alpha }
                : {}),
              ...(r.stay.y !== undefined ? { y: end ? r.stay.y : s.y } : {}),
            });
          if (end) return;
          if (r.x) o.x += r.x * PX;
          if (r.y) o.y += r.y * PX;
          if (r.sx) o.sx *= r.sx;
          if (r.sy) o.sy *= r.sy;
          if (r.alpha !== undefined) o.alpha *= r.alpha;
          if (r.clone) o.clone = r.clone * PX;
        }, step.d);
      }
    }
  }

  // Screen tints: one layer behind the Pokémon for palette blends, one for the
  // move's backdrop, one above everything for flashes.
  const layers = {};
  const layer = (name, depth) => {
    if (!layers[name]) {
      layers[name] = scene.add
        .rectangle(360, FH / 2, 720, FH, 0, 0)
        .setDepth(depth);
      made.push(layers[name]);
    }
    return layers[name];
  };
  // Cartridge background art, tiled over the field at three times its size.
  const arts = {};
  let scroll = [0, 0];
  const art = (name, key, depth) => {
    if (!scene.textures.exists(`mvbg-${key}`)) return null;
    scene.textures.get(`mvbg-${key}`).setFilter(1);
    arts[name]?.destroy();
    arts[name] = scene.add
      .tileSprite(0, 0, 720, FH, `mvbg-${key}`)
      .setOrigin(0, 0)
      .setTileScale(PX, PX)
      .setDepth(depth)
      .setAlpha(0);
    // The player's and the foe's versions of a background are mirror images.
    if (d < 0 && name !== "wave") arts[name].setFlipX(true);
    made.push(arts[name]);
    return arts[name];
  };
  // A palette blend toward a colour: a flat-colour copy of the Pokémon drawn
  // over it at the blend strength (Phaser tints can only darken).
  const monTint = (w, col, level) => {
    const s = stay[ix(w)];
    s.blend = level > 0 ? [hex(col), Math.min(1, level)] : null;
  };
  const tintAll = (sel, col, level) => {
    if (sel & 1) layer("pal", 1).setFillStyle(hex(col), Math.min(1, level));
    if (sel & 2) monTint(0, col, level);
    if (sel & 4) monTint(1, col, level);
  };
  function screen(step) {
    const born = now();
    const run = (frames, fn) => {
      const update = () => {
        const f = (now() - born) / FRAME;
        if (done) return false;
        if (f >= frames) {
          fn(frames, true);
          return false;
        }
        fn(f, false);
        return true;
      };
      update();
      live.add(update);
    };
    switch (step.c) {
      case "pal":
        return run(step.d + (step.hold ? step.hold + step.d : 0), (f) => {
          let level = lerp(step.f, step.to, clamp(f / step.d)) / 16;
          if (step.hold && f > step.d + step.hold)
            level =
              lerp(step.to, 0, clamp((f - step.d - step.hold) / step.d)) / 16;
          tintAll(step.sel, step.col, level);
        });
      case "cycle":
        return run(Math.min(240, step.d * Math.max(1, step.n)), (f, end) => {
          const phase = f / step.d,
            leg = Math.floor(phase),
            u = phase - leg;
          const level = end
            ? step.n % 2
              ? step.to
              : step.f
            : leg % 2
              ? lerp(step.to, step.f, u)
              : lerp(step.f, step.to, u);
          tintAll(step.sel, step.col, level / 16);
        });
      case "blink":
        return run(step.d * Math.max(1, step.n), (f, end) => {
          const first = Math.floor(f / (step.d / 2)) % 2 === 0;
          if (end) tintAll(step.sel, step.col2, 0);
          else
            tintAll(
              step.sel,
              first ? step.col : step.col2,
              (first ? step.y : step.y2) / 16,
            );
        });
      case "bgscroll":
        scroll = [(step.vx / 256) * (step.side ? d : 1), step.vy / 256];
        return;
      case "bgover":
        // A task's own background, blended over the field, then faded away.
        if (!art("over", step.img, 1.5)) return;
        if (step.vx || step.vy)
          scroll = [((step.vx || 0) / 256) * d, (step.vy || 0) / 256];
        return run(step.d * 2 + step.hold, (f, end) => {
          const u =
            f < step.d
              ? f / step.d
              : f > step.d + step.hold
                ? 1 - (f - step.d - step.hold) / step.d
                : 1;
          arts.over.setAlpha(end ? 0 : step.al * clamp(u));
        });
      case "bg":
        // Swapping in the move's backdrop replaces any earlier screen blend.
        layers.pal?.setFillStyle(0, 0);
        if (step.img && art("bg", step.img, 0.5) && step.at) {
          const spot = center(1);
          arts.bg.setFlipX(false);
          arts.bg.tilePositionX = step.at[0] - spot.x / PX;
          arts.bg.tilePositionY =
            step.at[1] - Math.min(spot.y + 16 * PX, 290) / PX;
        }
        if (step.img && arts.bg)
          return run(step.d, (f) => arts.bg.setAlpha(clamp(f / step.d)));
        return run(step.d, (f) =>
          layer("bg", 0.5).setFillStyle(
            hex(step.col),
            step.al * clamp(f / step.d),
          ),
        );
      case "bgoff": {
        const bg = layers.bg;
        layers.pal?.setFillStyle(0, 0);
        if (arts.bg) {
          const shown = arts.bg,
            from = shown.alpha;
          return run(step.d, (f, end) => {
            shown.setAlpha(from * (1 - clamp(f / step.d)));
            if (end) scroll = [0, 0];
          });
        }
        if (!bg) return;
        const from = bg.fillAlpha;
        return run(step.d, (f) =>
          bg.setFillStyle(bg.fillColor, from * (1 - clamp(f / step.d))),
        );
      }
      case "invert":
        return run(step.d, (f, end) =>
          layer("flash", 7).setFillStyle(0xffffff, end ? 0 : 0.7),
        );
      case "quake":
        scene.cameras.main.shake(
          (step.d * FRAME) / (scene.battleSpeed || 1),
          (Math.max(1, step.amp) * PX) / 720,
          true,
        );
        return;
      case "wave": {
        // Surf: a wall of water rolls up from the user's side of the field.
        if (step.img && art("wave", step.img, 4)) {
          // The cartridge's water tiles, rising with a rolling crest.
          const sea = arts.wave.setAlpha(0.8);
          return run(step.d, (f, end) => {
            const u = f / step.d;
            const rise = Math.sin(Math.PI * clamp(u * 1.1)) * FH;
            sea.setCrop(0, FH - rise, 720, rise);
            sea.tilePositionX += 2 * d;
            sea.tilePositionY = -(FH - rise) / PX + Math.sin(u * TAU * 3) * 2;
            if (end) sea.setAlpha(0);
          });
        }
        const water = layer("wave", 4).setFillStyle(hex(step.col), 0.62);
        return run(step.d, (f, end) => {
          const u = f / step.d;
          const rise = Math.sin(Math.PI * clamp(u * 1.1)) * FH;
          water
            .setSize(720, Math.max(1, rise))
            .setPosition(360 + Math.sin(u * TAU * 2) * 18 * d, FH - rise / 2);
          water.setOrigin(0.5, 0.5);
          if (end) water.setFillStyle(hex(step.col), 0);
        });
      }
    }
  }

  // Draw the Pokémon above the tint layers for the length of the move. They keep their order on the field (the one lower on the
  // screen is in front), and the user is drawn over its target while it lunges at it.
  const rank = (m) => 2 + (m.y || 0) / 100000;
  mons.forEach((m, w) => m.setDepth(rank(m) + (aim && w === 0 ? 0.01 : 0)));
  // The other Pokémon stays in front of the tint layers too (self-targeted moves).
  const others = Object.values(scene.fighters || {}).filter(
    (m) => m && m.active && !mons.includes(m),
  );
  const otherDepths = others.map((m) => m.depth);
  others.forEach((m) => m.setDepth(rank(m)));
  const covers = [],
    clones = [];
  const apply = () => {
    mons.forEach((m, w) => {
      const o = blank();
      effects[w] = effects[w].filter((fn) => fn(o));
      const s = stay[w];
      // The cartridge scales a Pokémon about its centre, not its feet.
      const tall = m.height * home[w].sy * 0.5;
      m.setPosition(
        home[w].x + s.x + o.x,
        home[w].y + s.y + o.y - tall * (1 - o.sy),
      );
      m.setScale(home[w].sx * o.sx, home[w].sy * o.sy);
      m.setAngle(home[w].angle + s.angle + o.angle);
      m.setAlpha((w === 0 && revealInScript ? 1 : home[w].alpha) * s.alpha * o.alpha);
      if (s.fill != null) m.setTintFill(s.fill);
      else if (s.tint != null) m.setTint(s.tint);
      else m.clearTint();
      if (o.clone && !clones[w]) {
        clones[w] = [-1, 1].map((side) => {
          const copy = scene.add
            .image(0, 0, m.texture.key, m.frame.name)
            .setOrigin(m.originX, m.originY)
            .setDepth(1.9)
            .setAlpha(0.5);
          copy.side = side;
          made.push(copy);
          return copy;
        });
      }
      clones[w]?.forEach((copy) =>
        copy
          .setVisible(!!o.clone && m.visible)
          .setPosition(m.x + copy.side * (o.clone || 0), m.y)
          .setScale(m.scaleX, m.scaleY),
      );
      if (s.blend && !covers[w]) {
        covers[w] = scene.add
          .image(0, 0, m.texture.key, m.frame.name)
          .setOrigin(m.originX, m.originY);
        made.push(covers[w]);
      }
      if (covers[w])
        covers[w]
          .setVisible(!!s.blend && m.visible)
          .setPosition(m.x, m.y)
          .setScale(m.scaleX, m.scaleY)
          .setAngle(m.angle)
          .setDepth(2.5)
          .setTintFill(s.blend ? s.blend[0] : 0)
          .setAlpha(s.blend ? s.blend[1] * m.alpha : 0);
    });
  };
  const tick = (time, delta) => {
    if (done) return;
    const passed = ((delta || 0) * (scene.battleSpeed || 1)) / FRAME;
    clock += passed * FRAME;
    for (const name of ["bg", "over"])
      if (arts[name]?.active) {
        arts[name].tilePositionX += scroll[0] * passed;
        arts[name].tilePositionY += scroll[1] * passed;
      }
    for (const update of live) if (!update()) live.delete(update);
    apply();
  };
  scene.events.on("update", tick);
  const finish = () => {
    if (done) return;
    done = true;
    scene.events.off("update", tick);
    scene.events.off("shutdown", finish);
    for (const update of live) update();
    live.clear();
    made.forEach((o) => o.active && o.destroy());
    others.forEach((m, i) => m.active && m.setDepth(otherDepths[i]));
    mons.forEach((m, w) => {
      if (!m.active) return;
      m.setPosition(home[w].x, home[w].y)
        .setScale(home[w].sx, home[w].sy)
        .setAngle(home[w].angle)
        .setAlpha(w === 0 && vanish ? 0 : w === 0 && reveal ? 1 : home[w].alpha)
        .setDepth(home[w].depth)
        .clearTint();
    });
  };
  scene.events.once("shutdown", finish);
  // finish() also runs on its own at the end of the move: drop the shutdown listener so one is not left behind for every move played.
  // A hit that has no shake of its own: the target shakes at the moment of impact, inside the move's own clock so nothing fights it.
  if (hurt && !same && !miss && !steps.some((s) => s.m === "shake" && s.w === 1))
    steps = [...steps, { t: Math.max(0, Math.round(impact / FRAME)), m: "shake", w: 1, n: 6, dl: 1, x: 3, y: 0 }];
  for (const step of steps)
    scene.time.delayedCall(step.t * FRAME, () => {
      if (done || mons.some((m) => !m.active)) return;
      if (step.s) sprite(step);
      else if (step.m) mon(step);
      else if (step.c) screen(step);
    });
  // Just before the arena moves on, so a faint or switch starts from a clean scene.
  scene.time.delayedCall(Math.max(0, duration - 20), finish);
  return {
    kind: entry.kind,
    impact,
    duration,
    shakes: steps.some((s) => s.m === "shake" && s.w === 1),
  };
}
