// Reads one Pokémon Platinum move script (pret/pokeplatinum res/moves/<move>/anim.s)
// and reduces it to a timeline of what happens when: the frame the particle
// emitters start, where they sit (user, target, travelling between), when the
// target shakes, how the background fades and how the Pokémon sprites move.
//
// Platinum draws its effects with binary particle systems (.spa), which this app
// cannot play, so only the *timing and structure* of each script is read here;
// the sprites themselves come from the Emerald sheets (see
// build-gen4-move-animations.mjs). Frames are DS frames (60 per second), close
// enough to the GBA's 59.73 that the renderer treats them the same.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

// BATTLE_COLOR_* constants, as 0-255 RGB.
const COLORS = {
  BATTLE_COLOR_BLACK: [0, 0, 0],
  BATTLE_COLOR_WHITE: [248, 248, 248],
  BATTLE_COLOR_DARK_BLUE: [0, 0, 96],
  BATTLE_COLOR_RED: [248, 40, 40],
  BATTLE_COLOR_GREEN: [40, 200, 40],
  BATTLE_COLOR_BLUE: [40, 80, 248],
  BATTLE_COLOR_YELLOW: [248, 232, 40],
  BATTLE_COLOR_PURPLE: [168, 40, 200],
  BATTLE_COLOR_PINK: [248, 120, 200],
  BATTLE_COLOR_ORANGE: [248, 144, 40],
  BATTLE_COLOR_BROWN: [152, 96, 40],
  BATTLE_COLOR_GRAY: [136, 136, 136],
  BATTLE_COLOR_CYAN: [72, 232, 232],
};
function color(token) {
  if (!token) return null;
  if (COLORS[token]) return COLORS[token];
  const n = Number(token);
  if (Number.isFinite(n)) return [(n & 31) << 3, ((n >> 5) & 31) << 3, ((n >> 10) & 31) << 3];
  return null;
}
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const place = (cb) =>
  /DEFENDER_SIDE/.test(cb)
    ? "foeSide"
    : /ATTACKER_SIDE/.test(cb)
      ? "userSide"
      : /DEFENDER/.test(cb)
        ? "target"
        : /ATTACKER/.test(cb)
          ? "user"
          : "free";
const role = (s) => (/DEFENDER/.test(s) ? "target" : /ATTACKER/.test(s) ? "user" : /PLAYER|ENEMY/.test(s) ? "any" : "user");

function unroll(list, out = []) {
  for (let i = 0; i < list.length; i++) {
    if (/^BeginLoop/.test(list[i])) {
      const n = num(list[i].split(/\s+/)[1]);
      let depth = 1,
        j = i + 1;
      const inner = [];
      for (; j < list.length; j++) {
        if (/^BeginLoop/.test(list[j])) depth++;
        if (/^EndLoop/.test(list[j])) depth--;
        if (!depth) break;
        inner.push(list[j]);
      }
      for (let k = 0; k < Math.min(Math.max(n, 1), 12); k++) unroll(inner, out);
      i = j;
    } else out.push(list[i]);
  }
  return out;
}

export function parsePlatinumAnim(root, id, block = null) {
  const file = join(root, "res/moves", id, "anim.s");
  if (!existsSync(file)) return null;
  const lines = readFileSync(file, "utf8")
    .split("\n")
    .map((l) => l.replace(/\/\/.*$/, "").trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("."));
  // A script is a few labelled blocks: L_0 chooses between them (attacker side, which
  // turn of a two-turn move, contest or not). Read the busiest one unless asked for another.
  const blocks = {};
  let label = "L_0";
  for (const l of lines) {
    const m = l.match(/^(L_\w+):$/);
    if (m) label = m[1];
    else (blocks[label] ||= []).push(l);
  }
  const busy = (b) => b.filter((l) => /^(CreateEmitter|Func_|Delay)/.test(l)).length;
  const names = Object.keys(blocks);
  const pick = block && blocks[block] ? block : names.sort((x, y) => busy(blocks[y]) - busy(blocks[x]) || x.localeCompare(y))[0];
  const body = blocks[pick] || [];
  const flat = unroll(body);

  const ev = { emitters: [], shakes: [], bgFades: [], battlerFades: [], battlerMoves: [], scales: [], hides: [], bgShakes: [], bgSwitch: null, funcs: [] };
  let t = 0,
    pendingTasks = 0,
    pendingEmitters = 0;
  const byIndex = {};
  for (const raw of flat) {
    const cmd = raw.split(/\s+/)[0];
    const rest = raw.slice(cmd.length).trim();
    const a = rest ? rest.split(",").map((s) => s.trim()) : [];
    switch (cmd) {
      case "Delay":
        t += num(a[0]);
        break;
      case "WaitForAnimTasks":
        t = Math.max(t, pendingTasks);
        break;
      case "WaitForAllEmitters":
        t = Math.max(t, pendingEmitters);
        break;
      case "CreateEmitter":
      case "CreateEmitterEx": {
        const ex = cmd === "CreateEmitterEx";
        const cb = a[ex ? 3 : 2] || "";
        const e = { t, at: place(cb), res: num(a[ex ? 2 : 1]), cb };
        ev.emitters.push(e);
        byIndex[ex ? num(a[1]) : ev.emitters.length - 1] = e;
        pendingEmitters = Math.max(pendingEmitters, t + 40);
        break;
      }
      case "Func_MoveEmitterA2BLinear":
      case "Func_MoveEmitterA2BParabolic": {
        const e = byIndex[num(a[0])] || ev.emitters[ev.emitters.length - 1];
        const frames = num(a[4]);
        if (e) e.move = { frames, curve: cmd.endsWith("Parabolic"), delay: num(a[3]) };
        pendingEmitters = Math.max(pendingEmitters, t + num(a[3]) + frames + 8);
        break;
      }
      case "Func_Shake": {
        const [x, y, interval, amount, targets = ""] = a;
        const s = { t, x: num(x), y: num(y), interval: num(interval), amount: num(amount), on: /DEFENDER/.test(targets) ? "target" : /ATTACKER/.test(targets) ? "user" : "any" };
        ev.shakes.push(s);
        pendingTasks = Math.max(pendingTasks, t + s.interval * s.amount);
        break;
      }
      case "Func_ShakeBg": {
        const [x, y, interval, amount, cycles] = a;
        const s = { t, x: num(x), y: num(y), interval: num(interval), amount: num(amount), cycles: num(cycles) || 1 };
        ev.bgShakes.push(s);
        pendingTasks = Math.max(pendingTasks, t + s.interval * s.amount * s.cycles);
        break;
      }
      case "Func_FadeBg": {
        const [, delay, a0, a1, col] = a;
        const f = { t, from: num(a0), to: num(a1), col: color(col), frames: Math.max(1, num(delay)) * Math.abs(num(a1) - num(a0)) };
        ev.bgFades.push(f);
        pendingTasks = Math.max(pendingTasks, t + f.frames);
        break;
      }
      case "Func_FadeBattlerSprite": {
        const [who, step, endDelay, col, alpha, hold] = a;
        const f = { t, on: role(who), step: num(step), col: color(col), alpha: num(alpha), hold: num(hold), end: num(endDelay) };
        f.frames = f.step * f.alpha * 2 + f.hold + f.end;
        ev.battlerFades.push(f);
        pendingTasks = Math.max(pendingTasks, t + f.frames);
        break;
      }
      case "Func_MoveBattler": {
        const [who, dx, dy, frames] = a;
        const m = { t, on: role(who), dx: num(dx), dy: num(dy), frames: num(frames) };
        ev.battlerMoves.push(m);
        pendingTasks = Math.max(pendingTasks, t + m.frames);
        break;
      }
      case "Func_MoveBattlerX":
      case "Func_MoveBattlerX2": {
        const [frames, dx, who] = a;
        const m = { t, on: role(who), dx: num(dx), dy: 0, frames: num(frames) };
        ev.battlerMoves.push(m);
        pendingTasks = Math.max(pendingTasks, t + m.frames);
        break;
      }
      case "Func_HideBattler":
        ev.hides.push({ t, on: role(a[0]), hide: /TRUE|^1$/.test(a[1] || "") });
        break;
      case "Func_ScaleBattlerSprite": {
        const pick = (re) => {
          const m = rest.match(re);
          return m ? +m[1] : 0;
        };
        const sc = {
          t,
          on: role(a[0]),
          x: [num(a[1]), num(a[2])],
          y: [num(a[3]), num(a[4])],
          hold: pick(/HOLD_F\((\d+)\)/),
          scale: pick(/SCALE_F\((\d+)\)/) || 10,
          restore: pick(/RESTORE_F\((\d+)\)/) || 10,
          cycles: pick(/CYCLES\((\d+)\)/) || 1,
        };
        sc.frames = (sc.scale + sc.restore + sc.hold) * sc.cycles;
        ev.scales.push(sc);
        pendingTasks = Math.max(pendingTasks, t + sc.frames);
        break;
      }
      case "SwitchBg":
        ev.bgSwitch = ev.bgSwitch || { t, id: num(a[0]) };
        break;
      default:
        if (/^Func_/.test(cmd)) ev.funcs.push({ t, name: cmd.slice(5) });
    }
  }
  const total = Math.max(t, pendingTasks, pendingEmitters);
  const firstOf = (list) => list.reduce((m, e) => Math.min(m, e.t), Infinity);
  const startAny = Math.min(firstOf(ev.emitters), firstOf(ev.battlerMoves), firstOf(ev.shakes), firstOf(ev.battlerFades), firstOf(ev.scales));
  const targetShakes = ev.shakes.filter((s) => s.on === "target");
  const onTarget = ev.emitters.filter((e) => e.at === "target" || e.at === "foeSide");
  const hit = targetShakes.length ? targetShakes[0].t : onTarget.length ? onTarget[0].t : null;
  return { id, block: pick, blocks: Object.keys(blocks), ...ev, total: Math.round(total), start: Number.isFinite(startAny) ? startAny : 0, hit, hits: targetShakes.map((s) => s.t) };
}
