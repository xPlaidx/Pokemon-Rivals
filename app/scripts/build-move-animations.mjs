// Builds the per-move battle animation table from the pinned Emerald decomp.
//
//   node scripts/build-move-animations.mjs [path-to-pokeemerald]
//
// Reads data/battle_anim_scripts.s (one script per move), the sprite templates,
// frame tables and affine tables in src/*.c, and writes:
//   src/move-animation-data.json      explicit entry for every Gen 3 Kanto move
//   scripts/move-animation-sheets.json sheets for import-battle-media.mjs
//   MOVE-ANIMATIONS.md                 move / cartridge script / closeness
//
// The cartridge runs ~230 C sprite callbacks and ~160 tasks. This file maps
// each one used by these moves onto a small set of renderer primitives
// (see SPRITES and TASKS below); what cannot be mapped is listed per move in
// MOVE-ANIMATIONS.md rather than silently dropped.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { Dex } from "@pkmn/sim";

const source =
  process.argv[2] ||
  fileURLToPath(new URL("../../../work/pokeemerald/", import.meta.url));
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => readFileSync(join(source, p), "utf8");
const commit = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: source,
  encoding: "utf8",
}).trim();
// asm/ is not in the sparse checkout; read the macro file from git.
const macroText = execFileSync(
  "git",
  ["show", "HEAD:asm/macros/battle_anim_script.inc"],
  { cwd: source, encoding: "utf8", maxBuffer: 1 << 24 },
);
const csrc = readdirSync(join(source, "src"))
  .filter((f) => f.endsWith(".c"))
  .map((f) => read("src/" + f))
  .join("\n");

// ---------------------------------------------------------------- constants
const consts = { TRUE: 1, FALSE: 0, DISPLAY_WIDTH: 240, DISPLAY_HEIGHT: 160 };
const defines = {};
for (const f of ["battle_anim.h", "rgb.h", "battle.h"])
  for (const m of read("include/constants/" + f).matchAll(
    /^#define (\w+)\s+(.+?)\s*(?:\/\/.*)?$/gm,
  ))
    defines[m[1]] = m[2];
const RGB = (r, g, b) => r | (g << 5) | (b << 10);
function value(expr) {
  if (expr === undefined || expr === "") return 0;
  const text = String(expr).replace(/\b[A-Za-z_]\w*\b/g, (id) => {
    if (id === "RGB" || id === "RGB2") return "RGB";
    if (id in consts) return consts[id];
    if (id in defines) {
      consts[id] = 0; // guard against cycles
      consts[id] = value(defines[id]);
      return `(${consts[id]})`;
    }
    return 0;
  });
  try {
    const v = Function("RGB", `return (${text});`)(RGB);
    return typeof v === "number" && Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}
const rgb = (c) => [c & 31, (c >> 5) & 31, (c >> 10) & 31].map((v) => v << 3);

// ------------------------------------------------------------------- macros
const macros = {};
for (const m of macroText.matchAll(/\.macro (\w+)[ \t]*([^\n]*)\n([\s\S]*?)\.endm/g)) {
  const body = m[3].match(/(createsprite|createvisualtask) (\w+),\s*(.*)/);
  if (!body) continue;
  macros[m[1]] = {
    params: m[2]
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => {
        const [name, def] = p.split("=");
        return { name: name.replace(/:req$/, ""), def };
      }),
    op: body[1],
    target: body[2],
    args: body[3],
  };
}
function splitArgs(text) {
  const out = [];
  let depth = 0,
    cur = "";
  for (const ch of text) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && !depth) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function expand(line) {
  const op = line.split(/\s+/)[0];
  const macro = macros[op];
  if (!macro) return line;
  const given = splitArgs(line.slice(op.length));
  const named = {};
  let pos = 0;
  for (const g of given) {
    const m = g.match(/^(\w+)=(.*)$/);
    if (m && macro.params.some((p) => p.name === m[1])) named[m[1]] = m[2];
    else {
      while (macro.params[pos] && macro.params[pos].name in named) pos++;
      if (macro.params[pos]) named[macro.params[pos++].name] = g;
    }
  }
  const args = macro.args.replace(/\\(\w+)/g, (_, n) => {
    const p = macro.params.find((x) => x.name === n);
    return `(${named[n] ?? p?.def ?? "-1"})`;
  });
  return `${macro.op} ${macro.target}, ${args}`;
}

// ------------------------------------------------------------------ scripts
const asm = read("data/battle_anim_scripts.s").split("\n");
const labels = {},
  order = [];
{
  let cur = null,
    skip = false;
  for (const raw of asm) {
    const l = raw.replace(/@.*/, "").trim();
    if (l === ".ifdef UBFIX") skip = true;
    else if (l === ".else") skip = false;
    if (/^\.(ifdef|else|endif)/.test(l)) continue;
    if (skip) continue;
    const m = l.match(/^(\w+):+$/);
    if (m) {
      cur = m[1];
      labels[cur] = [];
      order.push(cur);
    } else if (cur && l) labels[cur].push(l);
  }
}
const moveTable = [];
{
  let on = false;
  for (const raw of asm) {
    if (/^gBattleAnims_Moves::/.test(raw)) on = true;
    else if (on) {
      const m = raw.match(/\.4byte (Move_\w+)/);
      if (m) moveTable.push(m[1]);
      else if (/^\w+::/.test(raw)) break;
    }
  }
}
// Values the cartridge reads at run time; fixed here to the common case.
const RET = {
  AnimTask_IsContest: 0,
  AnimTask_IsTargetPlayerSide: 0,
  AnimTask_GetAttackerSide: 0,
  AnimTask_GetTargetSide: 1,
  AnimTask_IsHealingMove: 0,
  AnimTask_GetReturnPowerLevel: 2,
  AnimTask_GetFrustrationPowerLevel: 2,
  AnimTask_IsPowerOver99: 0,
  AnimTask_GetFuryCutterHitCount: 0,
  AnimTask_IsFuryCutterHitRight: 0,
  AnimTask_GetSeismicTossDamageLevel: 0,
  AnimTask_GetIceBallCounter: 0,
  AnimTask_GetBattleEnvironment: 0,
};
function flow(start, turn) {
  const out = [];
  let ret = 0,
    guard = 0;
  const stack = [];
  let label = start,
    index = 0;
  const jump = (to) => {
    label = to.trim();
    index = 0;
  };
  while (guard++ < 4000) {
    const list = labels[label];
    if (!list) break;
    if (index >= list.length) {
      const next = order[order.indexOf(label) + 1];
      if (!next) break;
      jump(next);
      continue;
    }
    const line = list[index++];
    const sp = line.indexOf(" ") < 0 ? line.length : line.search(/\s/);
    const op = line.slice(0, sp),
      rest = line.slice(sp).trim(),
      args = splitArgs(rest);
    if (op === "end") break;
    if (op === "return") {
      const back = stack.pop();
      if (!back) break;
      [label, index] = back;
    } else if (op === "call") {
      stack.push([label, index]);
      jump(rest);
    } else if (op === "goto") jump(rest);
    else if (op === "choosetwoturnanim") jump(args[turn & 1]);
    else if (op === "jumpifmoveturn") {
      if (value(args[0]) === turn) jump(args[1]);
    } else if (op === "jumpifcontest") continue;
    else if (op === "jumprettrue") {
      if (ret === 1) jump(args[0]);
    } else if (op === "jumpretfalse") {
      if (ret === 0) jump(args[0]);
    } else if (op === "jumpreteq") {
      if (ret === value(args[0])) jump(args[1]);
    } else if (op === "jumpargeq") {
      if (ret === value(args[1])) jump(args[2]);
    } else {
      const full = expand(line);
      const task = full.match(/^createvisualtask (\w+)/)?.[1];
      if (task && task in RET) ret = RET[task];
      out.push(full);
    }
  }
  return out;
}

// --------------------------------------------------- templates, frames, gfx
const templates = {};
for (const m of csrc.matchAll(/const struct SpriteTemplate (\w+)\s*=\s*\{([^}]*)\}/g))
  templates[m[1]] = Object.fromEntries(
    [...m[2].matchAll(/\.(\w+)\s*=\s*&?(\w+)/g)].map((x) => [x[1], x[2]]),
  );
const animCmds = {};
for (const m of csrc.matchAll(/const union AnimCmd (\w+)\[\]\s*=\s*\{([^}]*)\}/g))
  animCmds[m[1]] = m[2];
const animTables = {};
for (const m of csrc.matchAll(/const union AnimCmd \*const (\w+)\[\]\s*=\s*\{([^}]*)\}/g))
  animTables[m[1]] = m[2].match(/\w+/g) || [];
const affCmds = {};
for (const m of csrc.matchAll(/const union AffineAnimCmd (\w+)\[\]\s*=\s*\{([^}]*)\}/g))
  affCmds[m[1]] = m[2];
const affTables = {};
for (const m of csrc.matchAll(
  /const union AffineAnimCmd \*const (\w+)\[\]\s*=\s*\{([^}]*)\}/g,
))
  affTables[m[1]] = m[2].match(/\w+/g) || [];

function frames(name, tiles) {
  const out = [];
  let loop = false;
  for (const m of (animCmds[name] || "").matchAll(/ANIMCMD_(\w+)(?:\(([^)]*)\))?/g)) {
    if (m[1] === "FRAME") {
      const a = splitArgs(m[2]);
      out.push([
        Math.floor(value(a[0]) / tiles),
        Math.max(1, value(a[1])),
        ...(/hFlip\s*=\s*TRUE/.test(m[2]) ? [1] : []),
      ]);
    } else if (m[1] === "JUMP") loop = true;
    else if (m[1] === "LOOP") {
      const copy = out.slice();
      for (let i = 0; i < Math.min(value(m[2]), 6); i++) out.push(...copy);
    }
  }
  return { frames: out, loop };
}
// Affine tables become keyframes [frame, scaleX, scaleY, degrees]; 0x100 = 1x,
// 0x200 = twice the size (sprite.c inverts the value for the hardware).
function affine(name) {
  let sx = 256,
    sy = 256,
    rot = 0,
    t = 0,
    loop = false;
  const cmds = [...(affCmds[name] || "").matchAll(/AFFINEANIMCMD_(\w+)(?:\(([^)]*)\))?/g)];
  const keys = [];
  const key = () => keys.push([t, +(sx / 256).toFixed(3), +(sy / 256).toFixed(3), Math.round((-rot * 360) / 256)]);
  const seen = {};
  let i = 0,
    loops = {},
    guard = 0;
  while (i < cmds.length && t < 96 && guard++ < 400) {
    const [, kind, raw] = cmds[i];
    if (kind === "FRAME") {
      let [x, y, r, d] = splitArgs(raw).map(value);
      // Written as unsigned hex in the source: 0xFFF8 is -8, 0xF6 is -10.
      if (x >= 0x8000) x -= 0x10000;
      if (y >= 0x8000) y -= 0x10000;
      if (r >= 0x80 && r <= 0xff) r -= 0x100;
      if (!d) {
        sx = x;
        sy = y;
        rot = r;
        key();
      } else {
        if (!keys.length) key();
        sx += x * d;
        sy += y * d;
        rot += r * d;
        t += d;
        key();
      }
    } else if (kind === "JUMP") {
      loop = true;
      // A grow/shrink cycle that returns to where it started repeats as is.
      const state = `${sx},${sy},${((rot % 256) + 256) % 256}`;
      if (seen[value(raw)] === state || t === 0) break;
      seen[value(raw)] = state;
      i = value(raw) - 1;
    } else if (kind === "LOOP") {
      loops[i] = (loops[i] ?? value(raw)) - 1;
      if (loops[i] >= 0) i = -1;
    } else if (kind === "END") break;
    i++;
  }
  if (!keys.length) return null;
  if (keys.every((k) => k[1] === 1 && k[2] === 1 && k[3] === 0) && t < 2) return null;
  return { keys, length: t, loop };
}

const gfx = {};
{
  const file = {};
  for (const m of csrc.matchAll(
    /const u32 (gBattleAnimSprite(?:Gfx|Pal)_\w+)\[\]\s*=\s*INCGFX_U32\("([^"]+)"/g,
  ))
    file[m[1]] = m[2];
  const data = read("src/data/battle_anim.h");
  for (const m of data.matchAll(/\{(gBattleAnimSpriteGfx_\w+),\s*\w+,\s*(ANIM_TAG_\w+)\}/g))
    (gfx[m[2]] ||= {}).png = file[m[1]];
  for (const m of data.matchAll(/\{(gBattleAnimSpritePal_\w+),\s*(ANIM_TAG_\w+)\}/g))
    (gfx[m[2]] ||= {}).pal = file[m[1]];
}

// Move backgrounds: tileset image, palette and 32-wide tilemap per BG id.
const bgFiles = {};
for (const m of csrc.matchAll(/const u32 (gBattleAnim(?:Bg(?:Image|Palette|Tilemap)_\w+|FogTilemap))\[\]\s*=\s*INCGFX_U32\("([^"]+)"/g))
  bgFiles[m[1]] = m[2];
const bgTable = {};
for (const m of read("src/data/battle_anim.h").matchAll(/\[(BG_\w+)\]\s*=\s*\{(\w+),\s*(\w+),\s*(\w+)\}/g))
  bgTable[m[1]] = { key: m[1].replace("BG_", "").toLowerCase(), png: bgFiles[m[2]], pal: bgFiles[m[3]], map: bgFiles[m[4]] };
const dir = "graphics/battle_anims/backgrounds/";
// Backgrounds that tasks load themselves and blend over the field.
Object.assign(bgTable, {
  attract: { key: "attract", png: dir + "attract.png", pal: dir + "attract.png", map: dir + "attract.bin", clear: 1 },
  scary_face: { key: "scary_face", png: dir + "scary_face.png", pal: dir + "scary_face.png", map: dir + "scary_face_player.bin", clear: 1 },
  sandstorm: { key: "sandstorm", png: dir + "sandstorm_brew.png", pal: dir + "sandstorm_brew.png", map: dir + "sandstorm_brew.bin", clear: 1 },
  surf: { key: "surf", png: dir + "water.png", pal: dir + "water.png", map: dir + "water_player.bin", clear: 1 },
  surf_muddy: { key: "surf_muddy", png: dir + "water.png", pal: dir + "water_muddy.pal", map: dir + "water_player.bin", clear: 1 },
});
const backgrounds = new Set();
const useBg = (id) => {
  if (!bgTable[id]?.png) return null;
  backgrounds.add(id);
  return bgTable[id].key;
};

// ------------------------------------------------------------ deterministic
let seed = 1;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};
const spread = (n) => Math.round((rnd() * 2 - 1) * n);

// ----------------------------------------------------- sprite callback map
// a = script args after (battler, subpriority); b = where an unpositioned
// sprite starts (always the target, as on the cartridge). Positions are [who, x, y] in GBA pixels; who 2 = screen.
// Grades: x follows the callback's maths, c close, s simplified stand-in.
const A = 0,
  T = 1,
  S = 2;
const sel = (v) => (v ? T : A);
const go = (p, q, d, more = {}) => ({ p, q, d: Math.max(1, d), ...more });
const onMon = (a) => ({ p: [sel(a[2]), a[0], a[1]], end: "any", g: "x" });
const toTarget = (a) => ({ ...go([A, a[0], a[1]], [T, a[2], a[3]], a[4]), g: "x" });
const sinWave = (a) => ({
  ...go([A, a[0], a[1]], [T, 0, 0], 30),
  sin: [a[3], 0.82, 0],
  g: "c",
});
const hitsplat = (a) => ({ p: [sel(a[2]), a[0], a[1]], aff: a[3], end: "aff", g: "x", hit: 1 });
const powder = (a, b) => ({
  p: [b, a[0], a[1]],
  v: [0, a[3] / 256],
  sx: [a[4], (a[5] * a[2]) / 256, 0],
  life: a[2],
  g: "x",
});
const angle = (v) => (v / 256) * Math.PI * 2;
const SPRITES = {
  AnimAbsorptionOrb: (a) => ({ ...go([T, a[0], a[1]], [A, 0, 0], a[3]), arc: a[2], g: "x" }),
  AnimAcidPoisonBubble: (a) => ({ ...go([A, a[0], a[1]], [T, a[4], a[5]], a[2]), arc: -30, g: "c" }),
  AnimAcidPoisonDroplet: (a) => ({ ...go([T, a[0], a[1]], [T, a[0] + a[2], a[1] + a[4]], a[4]), g: "x" }),
  AnimWaterGunDroplet: (a) => ({ ...go([T, a[0], a[1]], [T, a[0] + a[2], a[1] + a[4]], a[4]), g: "x" }),
  AnimAirCutterSlice: (a) => ({ ...go([T, a[0], a[1]], [T, a[0] - 32, a[1] + 32], 8), life: 16, g: "c" }),
  AnimCuttingSlice: (a) => ({
    ...go([T, a[2] ? -a[0] : a[0], a[1]], [T, (a[2] ? -a[0] : a[0]) + (a[2] ? 32 : -32), a[1] + 32], 8),
    life: 18,
    fl: a[2] ? 1 : 0,
    g: "c",
  }),
  AnimRaiseSprite: (a) => ({ ...go([A, a[0], a[1]], [A, a[0], a[1] + a[2]], a[3]), anim: a[4], g: "x" }),
  AnimAngel: (a, b) => ({ p: [b, a[0], a[1]], v: [0, -0.3], life: 60, g: "s" }),
  AnimDevil: (a, b) => ({ p: [b, a[0], a[1]], sx: [8, 2, 0], life: 70, g: "s" }),
  AnimAngerMark: (a) => ({ p: [sel(a[0]), a[1], a[2]], end: "aff", g: "x" }),
  AnimFlyingParticle: (a) => ({
    ...go([S, -16, 30 + a[0] * 1.2 + spread(10)], [S, 256, 10 + a[1] + spread(10)], 46),
    sin: [6, 2, rnd()],
    mir: 1,
    g: "s",
  }),
  AnimAssistPawprint: (a) => ({ ...go([S, a[0], a[1]], [S, a[2], a[3]], a[4]), g: "c" }),
  AnimAuroraBeamRings: toTarget,
  AnimIceBeamParticle: toTarget,
  AnimDefensiveWall: (a) => ({ p: [A, a[0], a[1]], life: 54, al: 0.75, g: "c" }),
  AnimHitSplatBasic: hitsplat,
  AnimHitSplatHandleInvert: hitsplat,
  AnimFlashingHitSplat: (a) => ({ ...hitsplat(a), fo: 2 }),
  AnimHitSplatPersistent: (a) => ({ ...hitsplat(a), end: undefined, life: a[4] }),
  AnimHitSplatRandom: (a) => ({
    p: [sel(a[0]), spread(20), spread(12)],
    aff: a[1] < 0 ? Math.floor(rnd() * 4) : a[1],
    end: "aff",
    g: "c",
    hit: 1,
  }),
  AnimHitSplatOnMonEdge: (a) => ({ p: [sel(a[0]), a[1], a[2]], aff: a[3], end: "aff", g: "c", hit: 1 }),
  AnimCrossImpact: (a) => ({ p: [sel(a[2]), a[0], a[1]], life: a[3], g: "x", hit: 1 }),
  AnimBatonPassPokeball: () => ({ ...go([A, 0, 0], [A, 0, -90], 24, { h: 20 }), g: "s" }),
  AnimSpriteOnMonPos: onMon,
  AnimBlendThinRing: (a) => ({ p: [sel(a[2]), a[0], a[1]], end: "aff", al: 0.8, g: "c" }),
  AnimBellyDrumHand: (a) => ({ ...go([A, a[0] ? 40 : -40, 0], [A, a[0] ? 12 : -12, 0], 8), life: 14, g: "s" }),
  AnimBentSpoon: () => ({ p: [A, 12, -8], end: "anim", g: "s" }),
  AnimThrowProjectile: (a) => ({ ...toTarget(a), arc: a[5] }),
  InitIceBallAnim: (a) => ({ ...toTarget(a), arc: a[5] }),
  AnimBlackSmoke: (a, b) => ({ p: [b, a[0], a[1]], v: [((a[3] ? -1 : 1) * a[2]) / 256, 0], life: a[4], g: "c" }),
  AnimMoveParticleBeyondTarget: (a) => ({ ...toTarget(a), over: 1.4, g: "c" }),
  AnimSwirlingSnowball: (a) => ({ ...toTarget(a), tail: 16, g: "c" }),
  AnimBlockX: () => ({ ...go([T, 0, -40], [T, 0, 0], 10), life: 60, g: "s" }),
  AnimBonemerangProjectile: () => ({ ...go([A, 0, 0], [T, 0, 0], 20), arc: -40, ret: 1, g: "c" }),
  AnimBreathPuff: () => ({ p: [A, 24, -6], v: [1, -0.2], life: 16, g: "c" }),
  AnimBulletSeed: (a) => ({ ...go([A, a[0], a[1]], [T, 0, 0], 20), tail: 8, g: "c" }),
  AnimBite: (a, b) => ({
    ...go([b, a[0], a[1]], [b, a[0] + (a[3] / 256) * a[5], a[1] + (a[4] / 256) * a[5]], a[5]),
    aff: a[2],
    ret: 1,
    nx: 1,
    g: "x",
    hit: 1,
  }),
  AnimClappingHand: (a) => ({ ...go([A, -28, -24], [A, -6, -24], 6, { ret: 1 }), life: 30, g: "s" }),
  AnimClappingHand2: (a) => ({ ...go([A, 28, -24], [A, 6, -24], 6, { ret: 1 }), life: 30, fl: 1, g: "s" }),
  AnimHelpingHandClap: (a) => ({ ...go([A, a[0] ? 40 : -40, 0], [A, a[0] ? 10 : -10, 0], 8, { ret: 1 }), life: 40, g: "s" }),
  AnimClawSlash: (a, b) => ({ p: [b, a[0], a[1]], anim: a[2], end: "anim", g: "x", hit: 1 }),
  AnimCoinThrow: (a) => ({ ...go([A, a[0], a[1]], [T, a[2], a[3]], Math.round(112 / (a[4] / 256))), g: "c" }),
  AnimFallingCoin: () => ({ ...go([T, 0, -24], [T, spread(12), 14], 22), arc: -10, g: "s" }),
  AnimConfuseRayBallBounce: (a) => ({
    ...go([A, a[0], a[1]], [T, 0, 0], Math.round(112 / (a[2] / 256))),
    sin: [8, 4, 0],
    g: "c",
  }),
  AnimConfuseRayBallSpiral: (a) => ({ p: [T, a[0], a[1]], orb: [18, 2, 2, 0, 0.5], life: 60, g: "c" }),
  AnimConstrictBinding: (a) => ({ p: [T, a[0], a[1]], aff: a[2], life: 24 * Math.max(1, a[3]), g: "c" }),
  AnimConversion: (a) => ({ p: [A, a[0], a[1]], life: 60, nx: 1, al: 0.6, g: "c" }),
  AnimConversion2: (a) => ({ ...go([T, a[0], a[1]], [A, 0, 0], 20, { h: Math.max(0, a[2]) }), nx: 1, al: 0.6, g: "c" }),
  AnimCrossChopHand: (a) => ({ ...go([T, a[2] ? 40 : -40, -40], [T, 0, 0], 8, { h: 22 }), fl: a[2] ? 1 : 0, g: "s" }),
  AnimGhostStatusSprite: () => ({ p: [T, 0, -8], sx: [10, 1.5, 0], v: [0, -0.2], life: 60, al: 0.7, g: "s" }),
  AnimCurseNail: () => ({ ...go([A, 30, -10], [A, 8, 0], 8, { h: 20, ret: 1 }), life: 60, g: "s" }),
  AnimDirtPlumeParticle: (a) => {
    const w = sel(a[0]),
      x = a[1] === 1 ? -24 : 24,
      dx = a[1] === 1 ? -a[2] : a[2];
    return { ...go([w, x, 30], [w, x + dx, 30 + a[3]], a[5]), arc: a[4], nx: 1, g: "x" };
  },
  AnimDirtScatter: (a) => ({ ...go([A, a[0], a[1]], [T, a[3] + spread(10), a[4] + spread(10)], a[2]), g: "x" }),
  AnimDiveBall: (a) => ({ ...go([A, a[0], a[1]], [A, a[0], a[1] - 130], Math.max(8, a[2] * 2)), g: "s" }),
  AnimDiveWaterSplash: (a) => ({ p: [sel(a[0]), 0, 16], life: 36, g: "s" }),
  AnimSprayWaterDroplet: (a) => ({
    ...go([sel(a[1]), 0, -8], [sel(a[1]), (a[0] ? -1 : 1) * (20 + spread(18)), 28], 28),
    arc: -34,
    g: "s",
  }),
  AnimDizzyPunchDuck: (a) => ({ p: [T, a[0], a[1]], v: [a[2] / 256, 0], arcl: a[3], life: 40, g: "c" }),
  AnimDragonFireToTarget: toTarget,
  AnimDragonDanceOrb: (a) => ({ p: [A, 0, 0], orb: [44, 6, 2.5, a[0] / 65536, 0.5], life: 64, g: "c" }),
  AnimDragonRageFirePlume: (a) => ({ p: [sel(a[0]), a[1], a[2]], end: "anim", g: "x" }),
  AnimElectricPuff: (a) => ({ p: [sel(a[0]), a[1], a[2]], end: "anim", g: "x" }),
  AnimElectricity: (a) => ({ p: [T, a[0], a[1]], life: Math.max(6, a[2] + 6), g: "c" }),
  AnimEllipticalGust: (a) => ({ p: [T, a[0], a[1]], orb: [25, 25, 1.4, 0, 0.35], life: 71, g: "c" }),
  TranslateAnimSpriteToTargetMonLocation: toTarget,
  AnimEmberFlare: (a) => ({ ...go([sel(a[5]), a[0], a[1]], [sel(a[5]), a[0] + a[2], a[1] + a[3]], a[4]), g: "x" }),
  AnimTravelDiagonally: (a) => ({ ...go([sel(a[5]), a[0], a[1]], [sel(a[5]), a[0] + a[2], a[1] + a[3]], a[4]), g: "x" }),
  AnimEndureEnergy: (a) => ({ p: [sel(a[0]), a[1], a[2]], v: [0, -a[3]], end: "anim", nx: 1, g: "c" }),
  AnimEyeSparkle: (a) => ({ p: [A, a[0], a[1]], end: "anim", g: "x" }),
  AnimFallingFeather: (a) => ({
    ...go([T, a[0] + spread(30), -64], [T, a[0] + spread(30), 24], 70),
    sx: [12, 2, rnd()],
    g: "s",
  }),
  AnimFallingRock: (a) => ({ ...go([T, a[0], -56], [T, a[0], 14], 18), anim: a[1], tail: 6, g: "c", hit: 1 }),
  AnimFalseSwipeSlice: () => ({ ...go([T, -40, -10], [T, 40, -10], 10), life: 22, g: "s" }),
  AnimFalseSwipePositionedSlice: (a) => ({ p: [T, a[0], -10], life: 12, g: "s" }),
  AnimFang: () => ({ p: [T, 0, 0], end: "anim", g: "x", hit: 1 }),
  AnimSuperFang: () => ({ p: [T, 0, 0], end: "anim", g: "x", hit: 1 }),
  AnimFlyingMusicNotes: (a) => ({ p: [A, a[0], -a[1]], v: [a[2] / 2, -1], sx: [6, 2, 0], life: 40, g: "s" }),
  AnimFireCross: (a, b) => ({ p: [b, a[0], a[1]], v: [a[3], a[4]], life: a[2], g: "x" }),
  AnimFireRing: (a) => ({ ...go([A, a[0], a[1]], [T, 0, 0], 30, { h: 10 }), orb: [10, 10, 2, a[2] / 256, 1], g: "c" }),
  AnimFirePlume: (a) => ({ p: [A, a[0], a[1]], v: [a[4] / 4, -1], life: Math.max(12, a[2]), g: "s" }),
  AnimLargeFlame: (a, b) => ({ p: [b, a[0], a[1]], v: [a[4] / 2, a[5] / 2 - 0.5], life: Math.max(12, a[2]), g: "s" }),
  AnimParticleInVortex: (a) => ({
    p: [sel(a[6]), a[0], a[1]],
    v: [0, -a[2] / 256],
    sx: [a[5], (a[4] * a[3]) / 256, 0],
    life: a[3],
    g: "x",
  }),
  AnimFireSpiralInward: (a, b) => ({ p: [b, 0, 0], orb: [30, 0, 0.55, a[0] / 256, 1], life: 16, g: "c" }),
  AnimIcePunchSwirlingParticle: (a, b) => ({ p: [b, 0, 0], orb: [30, 0, 0.55, a[0] / 256, 1], life: 16, g: "c" }),
  AnimFireSpiralOutward: (a) => ({ p: [A, a[0], a[1]], orb: [4, 44, 1.5, a[3] / 256, 0.6], life: Math.max(20, a[2]), g: "c" }),
  AnimFireSpread: (a, b) => ({ p: [b, a[0], a[1]], v: [a[2] / 256, a[3] / 256], life: a[4], g: "x" }),
  AnimBasicFistOrFoot: (a) => ({ p: [sel(a[3]), a[0], a[1]], anim: a[4], life: a[2], g: "x", hit: 1 }),
  AnimFistOrFootRandomPos: (a) => ({
    p: [sel(a[0]), spread(20), spread(12)],
    anim: Math.max(0, a[2]),
    life: a[1],
    g: "c",
    hit: 1,
  }),
  AnimToTargetInSinWave: sinWave,
  AnimFlatterConfetti: (a) => ({
    p: [S, a[0] ? 248 : -8, 104],
    v: [(a[0] ? -1 : 1) * (4 + rnd() * 3.5), -(3.6 + rnd() * 1.8)],
    gr: 0.14,
    anim: Math.floor(rnd() * 12),
    life: 60,
    g: "c",
  }),
  // Spotlights are blended with the scene on the cartridge, not drawn solid.
  AnimFlatterSpotlight: (a) => ({ p: [T, a[0], a[1]], life: a[2] + 20, al: 0.35, add: 1, g: "c" }),
  AnimSpotlight: (a) => ({ p: [T, a[0], a[1]], life: 90, al: 0.35, add: 1, g: "c" }),
  AnimFlyingSandCrescent: (a) => ({
    p: [S, -32, a[0]],
    v: [a[1] / 256, a[2] / 256],
    life: Math.round(300 / (a[1] / 256)),
    mir: 1,
    g: "c",
  }),
  AnimFocusPunchFist: () => ({ p: [T, 0, 0], end: "aff", g: "c", hit: 1 }),
  AnimFollowMeFinger: (a) => ({ p: [sel(a[0]), 0, -34], sx: [10, 2, 0], life: 70, g: "c" }),
  AnimTauntFinger: (a) => ({ p: [sel(a[0]), 22, -24], end: "anim", g: "c" }),
  AnimMetronomeFinger: (a) => ({ p: [sel(a[0]), 22, -24], sx: [4, 3, 0], life: 60, g: "c" }),
  AnimForesightMagnifyingGlass: (a) => ({ p: [sel(a[0]), 0, 0], orb: [20, 4, 1.5, 0, 0.6], life: 80, g: "s" }),
  AnimFrenzyPlantRoot: (a) => ({ p: [A, a[1], a[2]], mix: a[0] / 100, anim: a[4], life: a[5], g: "c" }),
  AnimIngrainRoot: (a) => ({ p: [A, a[0], a[1]], anim: a[3], life: a[4], g: "x" }),
  AnimIngrainOrb: (a) => ({ p: [A, a[0], a[1]], v: [a[2], -0.6], sx: [a[3], 1, 0], life: a[4], g: "c" }),
  AnimFurySwipes: (a, b) => ({ p: [b, a[0], a[1]], anim: a[2], end: "anim", g: "x", hit: 1 }),
  AnimGrantingStars: (a) => ({ p: [sel(a[2]), a[0], a[1]], v: [a[3] / 256, a[4] / 256], life: a[5], g: "x" }),
  AnimSparklingStars: (a) => ({ p: [sel(a[2]), a[0], a[1]], v: [a[3] / 256, a[4] / 256], life: a[5], g: "x" }),
  AnimGreenStar: (a) => ({ p: [A, spread(30), 32], v: [0, -a[1] / 256], life: a[0], g: "c" }),
  AnimGrowingChargeOrb: (a) => ({ p: [sel(a[0]), 0, 0], end: "aff", g: "x" }),
  AnimGrowingShockWaveOrb: () => ({ p: [A, 0, 0], end: "aff", g: "x" }),
  AnimGuardRing: () => ({ ...go([A, 0, 40], [A, 0, -40], 40), al: 0.8, g: "c" }),
  AnimGuillotinePincer: (a) => ({ ...go([T, a[0] ? 40 : -40, -16], [T, a[0] ? 8 : -8, 0], 12, { h: 4 }), anim: a[0], life: 60, g: "s" }),
  AnimGustToTarget: toTarget,
  AnimHealBellMusicNote: (a) => ({ ...go([A, a[0], a[1]], [A, a[2], a[3]], a[4]), g: "x" }),
  AnimOrbitFast: (a) => ({ p: [A, 0, 0], orb: [a[0], a[0], 4, a[1] / 256, 0.4], life: 70, g: "c" }),
  AnimReversalOrb: (a) => ({ p: [A, 0, 0], orb: [a[0], a[0], 2, a[1] / 256, 0.4], life: 40, g: "c" }),
  AnimOrbitScatter: (a) => ({
    p: [A, 0, 0],
    v: [Math.sin(angle(a[0])) * 5, Math.cos(angle(a[0])) * 3.5],
    life: 30,
    nx: 1,
    g: "c",
  }),
  AnimHornHit: (a) => ({ ...go([T, a[0] - 30, a[1] + 12], [T, a[0], a[1]], a[2]), tail: 8, g: "c", hit: 1 }),
  AnimHydroCannonBeam: toTarget,
  AnimHydroCannonCharge: () => ({ p: [A, 18, 0], end: "aff", g: "c" }),
  AnimHyperBeamOrb: () => ({
    ...go([A, 20, spread(3)], [T, 0, spread(6)], 16 + Math.floor(rnd() * 6)),
    sin: [4, 1, rnd()],
    anim: Math.floor(rnd() * 8),
    g: "c",
  }),
  AnimHyperVoiceRing: (a) => ({ p: [A, a[0] ? 16 : 0, 0], end: "aff", al: 0.8, g: "c" }),
  AnimUproarRing: (a) => ({ p: [A, a[0], a[1]], end: "aff", al: 0.8, g: "c" }),
  AnimIceEffectParticle: (a) => ({ p: [T, a[0], a[1]], end: "aff", g: "x" }),
  AnimWaveFromCenterOfTarget: (a) => ({ p: [T, a[0], a[1]], end: "anim", g: "x" }),
  AnimMissileArc: (a) => ({ ...toTarget(a), arc: a[5], rot: 1 }),
  AnimTranslateStinger: (a) => ({ ...toTarget(a), rot: 1 }),
  AnimJaggedMusicNote: (a) => ({ p: [sel(a[0]), a[1], a[2]], v: [1.2, -0.6], life: 30, g: "s" }),
  AnimSlideHandOrFootToTarget: (a) => ({ ...go([sel(a[5]), a[0], a[1]], [T, a[2], a[3]], a[4]), anim: a[6], tail: 8, g: "c", hit: 1 }),
  AnimJumpKick: (a) => ({ ...go([sel(a[5]), a[0], a[1]], [T, a[2], a[3]], a[4]), anim: a[6], tail: 8, g: "c", hit: 1 }),
  AnimKinesisZapEnergy: (a) => ({ p: [A, a[0], a[1]], end: "anim", g: "c" }),
  AnimKnockOffStrike: (a) => ({ p: [T, a[0], a[1]], end: "anim", g: "c", hit: 1 }),
  AnimLeechLifeNeedle: (a) => ({ ...go([T, a[0], a[1]], [T, 0, 0], a[2]), tail: 10, rot: 1, g: "c" }),
  AnimLeechSeed: (a) => ({ ...toTarget(a), arc: a[5], tail: 10 }),
  AnimLeer: (a) => ({ p: [A, a[0], a[1]], end: "anim", g: "x" }),
  AnimLetterZ: (a) => ({ p: [A, a[0], -a[1]], v: [a[2] / 2, a[3] / 2], sin: [5, 3, 0], life: 40, g: "c" }),
  AnimSleepLetterZ: (a) => ({ p: [A, a[0], a[1]], v: [0.6, -0.6], end: "aff", life: 50, g: "c" }),
  AnimLick: (a) => ({ p: [T, a[0], a[1]], end: "anim", g: "x", hit: 1 }),
  AnimLightning: (a, b) => ({ p: [b, a[0], a[1]], end: "anim", g: "x" }),
  AnimLockOnTarget: () => ({ ...go([T, -60, -40], [T, 0, 0], 20), life: 90, g: "s" }),
  AnimLockOnMoveTarget: (a) => ({ p: [T, [-16, 16, 16, -16][a[0] & 3], [-16, -16, 16, 16][a[0] & 3]], life: 70, g: "s" }),
  AnimMagentaHeart: (a) => ({ p: [A, a[0], a[1]], v: [0, -1], sx: [8, 2, 0], life: 40, g: "c" }),
  AnimMeanLookEye: () => ({ p: [T, 0, 0], life: 70, al: 0.8, g: "c" }),
  AnimSpinningKickOrPunch: (a) => ({ p: [T, a[0], a[1]], anim: a[2], life: a[3], spin: 1, g: "x", hit: 1 }),
  AnimMegahornHorn: (a) => ({ ...go([T, a[0], a[1]], [T, a[2], a[3]], a[4]), tail: 10, g: "c", hit: 1 }),
  AnimMeteorMashStar: (a) => ({ ...go([T, a[0], a[1]], [T, a[0] + a[2], a[1] + a[3]], a[4]), g: "c" }),
  AnimMimicOrb: (a) => ({ ...go([T, a[0], a[1]], [A, 0, 0], 24, { h: 24 }), g: "c" }),
  AnimMoon: (a) => ({ p: [S, a[0], a[1]], life: 110, mir: 1, g: "c" }),
  AnimMoonlightSparkle: (a) => ({ p: [A, a[0], a[1] - 24], v: [0, 0.6], life: 40, g: "s" }),
  AnimMudSportDirt: (a) =>
    a[0] === 0
      ? { p: [A, a[1], a[2]], v: [Math.sign(a[1]) * 1.2, -3], gr: 0.3, life: 20, g: "s" }
      : { ...go([S, a[1], a[2] - 60], [S, a[1], a[2]], 14), g: "s" },
  AnimOutrageFlame: (a) => ({ p: [A, a[0], a[1]], v: [a[3] / 256, a[4] / 256], life: a[2], fo: Math.max(1, a[5]), g: "x" }),
  AnimOverheatFlame: (a) => ({
    p: [A, 0, a[4]],
    v: [Math.cos(angle(a[1])) * a[0] * 3, Math.sin(angle(a[1])) * a[0] * 1.8],
    life: a[3],
    nx: 1,
    g: "c",
  }),
  AnimPainSplitProjectile: (a) => ({ p: [sel(a[2]), a[0], a[1]], life: 30, g: "s" }),
  AnimPerishSongMusicNote: (a) => ({ p: [S, 16 + ((a[0] * 37) % 208), 12 + ((a[0] * 11) % 24)], v: [0, 0.35], life: 90, g: "s" }),
  AnimPerishSongMusicNote2: (a) => ({ p: [S, 120, 40], life: 60, g: "s" }),
  AnimPetalDanceBigFlower: (a) => ({ ...go([A, a[0], a[1]], [A, a[0], a[2]], a[3]), sx: [32, a[3] / 50, 0], g: "c" }),
  AnimPetalDanceSmallFlower: (a) => ({ ...go([A, a[0], a[1]], [A, a[0], a[2]], a[3]), sx: [8, a[3] / 40, 0], g: "c" }),
  AnimPinkHeart: (a, b) => ({ p: [b, 0, 0], v: [a[0] / 256, -0.7], sx: [6, 2, 0], life: 60, g: "s" }),
  AnimBubbleEffect: (a, b) => ({ p: [a[2] ? b : T, a[0], a[1]], v: [0, -0.3], sx: [3, 1.5, 0], end: "aff", life: 30, g: "c" }),
  InitPoisonGasCloudAnim: () => ({ ...go([A, 20, 0], [T, 0, 0], 60), sin: [6, 2, 0], tail: 30, g: "s" }),
  AnimMovePowderParticle: powder,
  AnimPowerAbsorptionOrb: (a) => ({ ...go([A, a[0], a[1]], [A, 0, 0], a[2]), g: "x" }),
  AnimPresent: (a) => ({ ...go([A, a[0], a[1]], [T, 0, 0], 40), arc: -44, g: "c" }),
  AnimItemSteal: (a) => ({ ...go([T, a[0], a[1]], [A, 0, 0], 36), arc: -40, g: "s" }),
  AnimTrickBag: (a) => ({ p: [A, 0, a[0]], mix: 0.5, sx: [48, 1.5, a[1] / 256], life: 70, g: "s" }),
  AnimProtect: (a) => ({ p: [A, a[0], a[1]], life: a[2], al: 0.7, g: "c" }),
  AnimQuestionMark: () => ({ p: [A, 20, -28], end: "anim", g: "c" }),
  AnimRapidSpin: (a) => ({ ...go([sel(a[0]), a[1], a[2]], [sel(a[0]), a[1], a[3]], a[4]), g: "c" }),
  AnimTranslateLinearSingleSineWave: (a) => ({ ...toTarget(a), arc: a[5] }),
  AnimRazorLeafParticle: (a) => ({
    ...go([A, 0, 0], [A, a[0] * a[2], a[1] * a[2]], a[2]),
    v: [0, 0.35],
    sx: [8, 1.5, rnd()],
    tail: 50,
    g: "c",
  }),
  AnimRecycle: () => ({ p: [A, 0, -34], life: 60, al: 0.8, g: "c" }),
  AnimParticleBurst: (a, b) => ({ p: [b, 0, 0], v: [a[0] / 256, 0], arcl: a[1], life: 40, g: "x" }),
  AnimRedHeartProjectile: (a) => ({ ...go([A, a[0], a[1]], [T, 0, 0], 60), sin: [10, 2, 0], g: "c" }),
  AnimRedHeartRising: (a) => ({ ...go([S, a[0], 160], [S, a[0], 64], Math.round(96 / (a[1] / 256)), { h: a[2] }), sx: [4, 1, 0], g: "x" }),
  AnimRedX: (a) => ({ p: [sel(a[0]), 0, 0], life: a[1], g: "x" }),
  AnimWallSparkle: onMon,
  AnimRevengeScratch: (a) => ({ p: [sel(a[2]), a[0], a[1]], end: "anim", g: "x", hit: 1 }),
  AnimRoarNoiseLine: (a) => ({ p: [A, a[0], a[1]], v: [2.5, (a[2] - 1) * 2.5], anim: a[2] === 1 ? 1 : 0, vf: a[2] === 0 ? 1 : 0, life: 14, g: "x" }),
  AnimRockBlastRock: toTarget,
  AnimRockFragment: (a, b) => ({ ...go([b, a[0], a[1]], [b, a[0] + a[2], a[1] + a[3]], a[4]), anim: a[5], g: "x" }),
  AnimRockTomb: (a) => ({ ...go([T, a[0], a[1] - a[2]], [T, a[0], a[1]], 10), anim: a[4], life: 70, g: "c", hit: 1 }),
  AnimShadowBall: (a) => ({ ...go([A, 0, 0], [T, 0, 0], a[0] + a[1] + a[2]), g: "c" }),
  AnimSharpenSphere: () => ({ p: [A, 0, -12], end: "anim", g: "c" }),
  AnimWhipHit: (a, b) => ({ p: [b, a[0], a[1]], end: "anim", side: 1, g: "x", hit: 1 }),
  AnimSlashSlice: (a) => ({ p: [T, a[1], a[2]], end: "anim", fl: a[0] ? 0 : 0, g: "c", hit: 1 }),
  AnimSlidingKick: (a) => ({ ...go([T, a[0], a[1]], [T, a[0] + a[2], a[1]], a[3]), g: "c", hit: 1 }),
  AnimSlowFlyingMusicNotes: (a) => ({ p: [A, a[0], a[1] - 12], v: [-0.5, -0.7], sx: [6, 2, rnd()], life: 60, g: "s" }),
  AnimSludgeBombHitParticle: (a, b) => ({ ...go([b, 0, 0], [b, a[0], a[1]], a[2]), arc: -8, g: "c" }),
  AnimSludgeProjectile: (a) => ({ ...go([A, a[0], a[1]], [T, 0, 0], a[2]), arc: -30, g: "x" }),
  AnimSmallBubblePair: (a) => ({ p: [sel(a[3]), a[0], a[1]], sx: [4, 2, 0], v: [0, -0.2], life: a[2], g: "c" }),
  AnimSmallDriftingBubbles: (a) => ({ p: [T, a[0], a[1]], v: [spread(10) / 10, -(1 + rnd())], life: 30, g: "c" }),
  InitSwirlingFogAnim: (a) => ({ p: [sel(a[4]), a[0], a[1]], orb: [a[2] / 2, a[2] / 2, 2, rnd(), 0.3], life: 64, al: 0.7, g: "s" }),
  AnimSoftBoiledEgg: (a) => ({ p: [A, a[0], a[1]], v: [0, -0.5], life: 60, g: "s" }),
  AnimSonicBoomProjectile: toTarget,
  AnimSparkElectricity: (a) => ({
    p: [sel(a[4]), Math.sin(angle(a[2])) * a[0], Math.cos(angle(a[2])) * a[1]],
    life: a[3],
    nx: 1,
    g: "x",
  }),
  AnimSparkElectricityFlashing: (a, b) => ({
    p: [b, a[0] + Math.sin(angle(a[3])) * a[2], a[1] + Math.cos(angle(a[3])) * a[2]],
    life: a[5],
    fo: 2,
    nx: 1,
    g: "c",
  }),
  AnimSpikes: (a) => ({ ...toTarget(a), arc: -40, tail: 30, g: "c" }),
  AnimBoneHitProjectile: (a) => ({ ...go([T, a[0], a[1]], [T, a[2], a[3]], a[4]), g: "x", hit: 1 }),
  AnimSpinningSparkle: (a, b) => ({ p: [b, a[0], a[1]], end: "anim", g: "x" }),
  AnimSpitUpOrb: (a) => ({
    p: [A, 0, 0],
    v: [Math.sin(angle(a[0])) * (a[1] / 3), Math.cos(angle(a[0])) * (a[1] / 3)],
    life: 24,
    nx: 1,
    g: "c",
  }),
  AnimSwallowBlueOrb: (a) => ({ ...go([A, a[0] + spread(16), a[1] - 30], [A, 0, 0], 20), g: "s" }),
  AnimSporeParticle: (a) => ({ p: [T, a[0], a[1]], v: [0, 24 / 256], sx: [32, (2 * a[3]) / 256, a[2] / 256], anim: a[4], life: a[3], g: "x" }),
  AnimStompFoot: (a) => ({ ...go([T, a[0], a[1]], [T, 0, 0], 6, { h: a[2] }), tail: 8, g: "c", hit: 1 }),
  AnimStringWrap: (a) => ({ p: [T, a[0], a[1]], life: 50, g: "c" }),
  AnimSunlight: () => ({ ...go([S, 0, 0], [S, 256, 224], 60), mir: 1, g: "x" }),
  AnimSuperpowerOrb: (a) => ({ ...go([sel(a[0]), 0, 0], [sel(!a[0]), 0, 0], 16, { h: 50 }), g: "s" }),
  AnimSuperpowerRock: (a) => ({ ...go([S, a[0], a[1]], [A, 0, -30], 30, { h: 20 }), mir: 1, g: "s" }),
  AnimSuperpowerFireball: (a) => ({ ...go([sel(a[0]), 0, 0], [sel(!a[0]), 0, 0], 16), g: "s" }),
  AnimSweetScentPetal: (a) => ({ p: [S, 0, a[0]], v: [2.2, 0.4], sin: [5, 3, rnd()], anim: a[1], life: a[2], mir: 1, g: "c" }),
  AnimSwordsDanceBlade: (a) => ({ p: [A, a[0], a[1]], end: "aff", tailv: [0, -6], tail: 12, g: "c" }),
  AnimTealAlert: (a) => ({ ...go([T, a[0], a[1]], [T, 0, 0], a[2]), rot: 1, g: "x" }),
  AnimTearDrop: (a) => {
    const dir = a[1] % 2 ? 1 : -1;
    return { ...go([sel(a[0]), dir * 8, -12], [sel(a[0]), dir * (22 + (a[1] > 1 ? 10 : 0)), 10], 22), arc: -14, g: "c" };
  },
  AnimThoughtBubble: (a) => ({ p: [sel(a[0]), 24, -30], life: a[1] + 24, g: "c" }),
  AnimThunderWave: (a) => ({ p: [T, a[0], a[1]], life: 20, g: "x" }),
  AnimThunderboltOrb: (a) => ({ p: [T, a[1], a[2]], life: a[0], g: "c" }),
  AnimTriAttackTriangle: (a) => ({ ...go([A, a[0], a[1]], [T, 0, 0], 20, { h: 56 }), g: "c" }),
  AnimMoveTwisterParticle: (a) => ({
    ...go([T, 0, 32], [T, 0, 32 - a[1]], a[0]),
    sx: [a[3] / 2, a[0] / Math.max(8, 256 / Math.max(1, a[2])), rnd()],
    g: "c",
  }),
  AnimWaterBubbleProjectile: (a) => ({ ...go([A, a[0], a[1]], [T, spread(a[2] / 2), spread(a[3] / 4)], a[6]), sin: [4, 2, rnd()], g: "c" }),
  AnimWaterPulseBubble: (a) => ({ p: [S, a[0], a[1]], v: [a[3] * 0.5, -0.8], sx: [a[2], 2, 0], life: Math.max(20, a[5]), mir: 1, g: "s" }),
  AnimWaterPulseRing: (a) => ({ ...go([A, a[0], a[1]], [T, 0, 0], a[2]), sin: [a[3] / 2, 2, 0], g: "c" }),
  AnimWavyMusicNotes: (a) => ({ ...go([A, 0, 0], [T, 0, 0], 40), sin: [8, 2, 0], anim: a[0], g: "c" }),
  AnimWeakFrustrationAngerMark: (a) => ({ p: [A, a[0], a[1]], life: 30, g: "c" }),
  AnimTranslateWebThread: (a) => ({ ...go([A, a[0], a[1]], [T, 0, 0], 24), sin: [a[3], 0.5, 0], g: "c" }),
  AnimWhirlwindLine: (a) => ({ ...go([sel(a[2]), a[0] - 36, a[1] + a[4] * 6], [sel(a[2]), a[0] + 36, a[1] + a[4] * 6], 10, { ret: 1 }), life: a[3], g: "c" }),
  AnimWhiteHalo: (a, b) => ({ p: [b, 0, 0], life: 40, al: 0.7, g: "c" }),
  AnimWillOWispOrb: (a) => ({ ...go([A, 12, 0], [T, 0, 0], 50, { h: 10 + a[0] * 6 }), sin: [8, 2, 0], g: "s" }),
  AnimWillOWispFire: (a) => ({ p: [T, 0, 0], orb: [20, 20, 1.5, a[0] / 6, 0.4], life: 50, g: "s" }),
  AnimWishStar: () => ({ ...go([S, 250, 8], [S, 60, 60], 60), mir: 1, g: "s" }),
  AnimYawnCloud: () => ({ ...go([A, 20, -8], [T, 0, 0], 60), sin: [6, 1.5, 0], g: "c" }),
  AnimViceGripPincer: (a) => ({
    ...go([T, a[0] ? -32 : 32, a[0] ? 32 : -32], [T, a[0] ? -16 : 16, a[0] ? 16 : -16], 6),
    anim: a[0] ? 1 : 0,
    tail: 12,
    g: "c",
    hit: 1,
  }),
  AnimSolarBeamBigOrb: (a) => ({ ...go([A, a[0], a[1]], [T, 0, 0], a[2]), anim: a[3], g: "x" }),
  AnimSmellingSaltsHand: (a) => ({ ...go([sel(a[0]), a[1] ? 40 : -40, 0], [sel(a[0]), a[1] ? 14 : -14, 0], 5, { ret: 1 }), fl: a[1] ? 0 : 1, anim: 0, life: 12 * Math.max(1, a[2]), g: "s" }),
  AnimSmellingSaltExclamation: (a) => ({ p: [sel(a[0]), 0, -40], life: a[1] || 30, g: "s" }),
  AnimSkyAttackBird: () => ({ ...go([A, 0, 0], [T, 0, 0], 12), over: 1.6, g: "c" }),
  AnimRockScatter: (a) => ({ p: [T, a[0], a[1]], v: [Math.sign(a[0]) * 1.4, -1.6], gr: 0.2, anim: a[3], life: 22, nx: 1, g: "c" }),
  AnimNeedleArmSpike: (a) =>
    a[1] === 0
      ? { ...go([sel(a[0]), a[2], a[3]], [sel(a[0]), 0, 0], a[4]), rot: 1, nx: 1, g: "x" }
      : { ...go([sel(a[0]), 0, 0], [sel(a[0]), a[2], a[3]], a[4]), rot: 1, nx: 1, g: "x" },
  AnimFlyBallAttack: (a) => ({ ...go([S, -32, -32], [T, 0, 0], a[0]), over: 1.5, mir: 1, g: "c", hit: 1 }),
  AnimFlyBallUp: (a) => ({ ...go([A, a[0], a[1]], [A, a[0], a[1] - 150], 18, { h: 10 }), hide: 1, g: "c" }),
  AnimBounceBallShrink: () => ({ p: [A, 0, 0], end: "aff", hide: 1, g: "c" }),
  AnimBounceBallLand: () => ({ ...go([T, 0, -110], [T, 0, 0], 9, { ret: 1 }), show: 1, g: "c", hit: 1 }),
  AnimDigDirtMound: (a) => ({ p: [sel(a[0]), -16 + a[1] * 32, 32], frame: a[1], life: a[2], nx: 1, g: "x" }),
  AnimAirWaveCrescent: (a) => ({ ...go([A, a[0], a[1]], [T, a[2], a[3]], a[4]), g: "x" }),
  AnimRazorWindTornado: (a) => ({ p: [A, a[0], a[1] + 16], orb: [a[3], a[3], (a[5] * a[4]) / 256, a[2] / 256, 0.3], life: a[4], g: "c" }),
  InitIceBallParticle: () => ({ p: [T, 0, 0], v: [spread(15) / 10, -(1 + rnd())], gr: 0.12, frame: 1, life: 26, g: "c" }),
  AnimRainDrop: () => ({ ...go([S, 0, 0], [S, 0, 0], 1), g: "c" }),
  AnimZapCannonSpark: (a) => ({ ...go([A, a[0], a[1]], [T, 0, 0], a[3]), orb: [a[2], a[2], 2, a[4] / 256, 1], g: "c" }),
};
// Sprite templates with no graphics: they move a Pokémon or tint the screen.
// Background, attacker, target (partners do not exist in single battles).
const palSel = (s) => (s & 1 ? 1 : 0) | (s & 0x02 ? 2 : 0) | (s & 0x04 ? 4 : 0);
const blendDur = (from, to, delay) => Math.max(1, Math.abs(to - from) * (Math.max(0, delay) + 1));
// BeginNormalPaletteFade moves the blend two steps at a time.
const fadeDur = (from, to, delay) => Math.max(1, Math.ceil(Math.abs(to - from) / 2) * (Math.max(0, delay) + 1));
const CONTROL = {
  DoHorizontalLunge: (a) => [{ m: "lunge", w: 0, x: a[1] * a[0], d: a[0] }, a[0] * 2],
  DoVerticalDip: (a) => [{ m: "dip", w: sel(a[2]), y: a[1] * a[0], d: a[0] }, a[0] * 2],
  SlideMonToOffset: (a) => [{ m: "slide", w: sel(a[0]), x: a[1], y: a[3] === 1 ? -a[2] : a[2], d: a[4] }, a[4]],
  SlideMonToOriginalPos: (a) => [{ m: "home", w: sel(a[0]), d: a[2] }, a[2]],
  SlideMonToOffsetAndBack: (a) => [{ m: "jab", w: sel(a[0]), x: a[1], y: a[3] === 1 ? -a[2] : a[2], d: a[4], back: a[5] ? 1 : 0 }, a[4] * (a[5] ? 2 : 1)],
  AnimBowMon: (a) => [{ m: "bow", w: 0, ph: a[0] }, a[0] === 1 ? 4 : 8],
  AnimShakeMonOrBattlePlatforms: (a) => {
    const kind = a[3];
    const d = a[2] * Math.max(1, a[1]);
    if (kind === value("SHAKE_MON_X") || kind === value("SHAKE_MON_Y"))
      return [{ m: "shake", w: a[4] & 4 || a[4] === 1 ? 1 : 0, x: kind === value("SHAKE_MON_X") ? a[0] : 0, y: kind === value("SHAKE_MON_Y") ? a[0] : 0, n: a[2], dl: a[1] }, d];
    return [{ c: "quake", ax: kind === value("SHAKE_BG_X") ? 0 : 1, amp: Math.abs(a[0]), d }, d];
  },
  AnimSimplePaletteBlend: (a) => {
    const d = fadeDur(a[2], a[3], a[1]);
    return [{ c: "pal", sel: palSel(a[0]), f: a[2], to: a[3], col: rgb(a[4]), d }, d];
  },
  AnimComplexPaletteBlend: (a) => {
    const d = Math.max(2, (a[1] + 1) * 2);
    return [{ c: "blink", sel: palSel(a[0]), n: a[2], col: rgb(a[3]), y: a[4], col2: rgb(a[5]), y2: a[6], d }, d * Math.max(1, a[2])];
  },
};

// ------------------------------------------------------------------- tasks
const who = (v) => (v === 1 || v === 3 ? 1 : 0);
const shake = (a) => [{ m: "shake", w: who(a[0]), x: a[1], y: a[2], n: a[3], dl: a[4] }, a[3] * (a[4] + 1)];
const generic = (kind, w, d, grade = "s") => () => [{ m: kind, w, d }, d, grade];
const bolt = (x, y) =>
  [0, 1, 2, 3].map((n) => ({ tpl: "gLightningSpriteTemplate", dt: n * 2, spec: { p: [T, x + (n % 2 ? 6 : -6), y - 72 + n * 24], end: "anim" } }));
const TASKS = {
  AnimTask_ShakeMon: (a) => [...shake(a), "x"],
  AnimTask_ShakeMon2: (a) => [...shake(a), "x"],
  AnimTask_ShakeMonInPlace: (a) => [...shake(a), "x"],
  AnimTask_ShakeTargetBasedOnMovePowerOrDmg: (a) => [{ m: "shake", w: 1, x: a[3] ? 0 : 5, y: a[3] ? 5 : 0, n: Math.max(4, a[2] || 6), dl: 1 }, Math.max(4, a[2] || 6) * 2, "c"],
  AnimTask_ShakeTargetInPattern: (a) => [{ m: "shake", w: 1, x: a[2] ? 0 : a[1], y: a[2] ? a[1] : 0, n: a[0], dl: 1 }, a[0] * 2, "c"],
  AnimTask_HorizontalShake: (a) =>
    a[0] >= 4
      ? [{ c: "quake", ax: 0, amp: a[1] + 3 || 6, d: a[2] }, a[2], "c"]
      : [{ m: "shake", w: who(a[0]), x: a[1] + 3 || 6, y: 0, n: Math.ceil(a[2] / 2), dl: 1 }, a[2], "c"],
  AnimTask_ShakeBattlePlatforms: (a) => [{ c: "quake", ax: Math.abs(a[1]) > Math.abs(a[0]) ? 1 : 0, amp: Math.max(Math.abs(a[0]), Math.abs(a[1])), d: a[2] * (a[3] + 1) }, a[2] * (a[3] + 1), "x"],
  AnimTask_BlendBattleAnimPal: (a) => {
    const d = blendDur(a[2], a[3], a[1]);
    return [{ c: "pal", sel: palSel(a[0]), f: a[2], to: a[3], col: rgb(a[4]), d }, d, "x"];
  },
  AnimTask_BlendBattleAnimPalExclude: (a) => {
    const d = blendDur(a[2], a[3], a[1]);
    return [{ c: "pal", sel: 1 | (a[0] === 0 ? 4 : a[0] === 1 ? 2 : 6), f: a[2], to: a[3], col: rgb(a[4]), d }, d, "c"];
  },
  AnimTask_BlendColorCycle: (a) => {
    const d = fadeDur(a[3], a[4], a[1]);
    return [{ c: "cycle", sel: palSel(a[0]), n: a[2], f: a[3], to: a[4], col: rgb(a[5]), d }, Math.min(240, d * Math.max(1, a[2])), "x"];
  },
  AnimTask_BlendColorCycleExclude: (a) => {
    const d = fadeDur(a[3], a[4], a[1]);
    return [{ c: "cycle", sel: 7, n: a[2], f: a[3], to: a[4], col: rgb(a[5]), d }, Math.min(240, d * Math.max(1, a[2])), "c"];
  },
  AnimTask_BlendMonInAndOut: (a) => {
    const d = Math.max(1, a[2] * (a[3] + 1));
    return [{ c: "cycle", sel: who(a[0]) ? 4 : 2, n: a[4] * 2, f: 0, to: a[2], col: rgb(a[1]), d }, Math.min(240, d * a[4] * 2), "x"];
  },
  AnimTask_InvertScreenColor: () => [{ c: "invert", d: 3 }, 3, "c"],
  AnimTask_Flash: () => [{ c: "pal", sel: 7, f: 16, to: 0, col: [248, 248, 248], d: 40 }, 40, "c"],
  AnimTask_ScaleMonAndRestore: (a) => [{ m: "scale", w: who(a[3]), kx: +(256 / (256 + a[0] * a[2])).toFixed(3), ky: +(256 / (256 + a[1] * a[2])).toFixed(3), d: a[2] }, a[2] * 2, "x"],
  AnimTask_SwayMon: (a) => {
    const per = Math.max(4, Math.round(65536 / Math.max(1, a[2])));
    return [{ m: "sway", w: who(a[4]), v: a[0], amp: a[1], n: a[3], d: per }, per * a[3], "c"];
  },
  AnimTask_TranslateMonElliptical: (a) => {
    const per = Math.max(4, 256 >> Math.min(5, a[4]));
    return [{ m: "ellipse", w: who(a[0]), rx: a[1], ry: a[2], n: a[3], d: per, abs: 1 }, per * a[3], "x"];
  },
  AnimTask_TranslateMonEllipticalRespectSide: (a) => {
    const per = Math.max(4, 256 >> Math.min(5, a[4]));
    return [{ m: "ellipse", w: who(a[0]), rx: a[1], ry: a[2], n: a[3], d: per }, per * a[3], "x"];
  },
  AnimTask_RockMonBackAndForth: (a) => {
    const per = (8 - 2 * Math.min(2, Math.max(0, a[2]))) * 4;
    return [{ m: "rock", w: who(a[0]), n: a[1], d: per, deg: 8 + 6 * Math.min(2, Math.max(0, a[2])) }, per * a[1], "c"];
  },
  AnimTask_WindUpLunge: (a) => [{ m: "windup", w: who(a[0]), x1: a[1], d1: a[3], h: a[4], x2: a[5], d2: a[6] }, a[3] + a[4] + a[6], "x"],
  AnimTask_RotateMonSpriteToSide: (a) => [{ m: "tilt", w: who(a[2]), deg: Math.round((a[0] * a[1] * 360) / 65536), d: a[0], mode: a[3] }, a[0] * (a[3] === 2 ? 2 : 1), "c"],
  AnimTask_RotateMonToSideAndRestore: (a) => [{ m: "tilt", w: who(a[2]), deg: Math.round((a[0] * a[1] * 360) / 65536), d: a[0], mode: a[3] }, a[0] * (a[3] === 2 ? 2 : 1), "c"],
  AnimTask_SlideOffScreen: (a) => [{ m: "leave", w: who(a[0]), v: a[1] }, 30, "c"],
  AnimTask_AttackerFadeToInvisible: (a) => [{ m: "fade", w: 0, to: 0, d: 16 * (a[0] + 1) }, 16 * (a[0] + 1), "x"],
  AnimTask_AttackerFadeFromInvisible: (a) => [{ m: "fade", w: 0, to: 1, d: 16 * (a[0] + 1) }, 16 * (a[0] + 1), "x"],
  AnimTask_SetAttackerInvisibleWaitForSignal: () => [{ m: "fade", w: 0, to: 0, d: 1 }, 1, "c"],
  AnimTask_SetGrayscaleOrOriginalPal: (a) => [{ m: "tint", w: who(a[0]), col: a[1] ? null : [150, 150, 150] }, 1, "c"],
  AnimTask_MetallicShine: () => [{ m: "flash", w: 0, col: [200, 200, 220], d: 40 }, 40, "s"],
  AnimTask_ElectricBolt: (a) => [bolt(a[0], a[1]), 18, "c"],
  AnimTask_CreateSurfWave: (a) => [{ c: "wave", img: useBg(a[0] ? "surf_muddy" : "surf"), col: a[0] ? [120, 96, 56] : [56, 120, 232], d: 96 }, 110, "c"],
  AnimTask_StartSlidingBg: (a) => [{ c: "bgscroll", vx: a[0], vy: a[1], side: a[2] ? 1 : 0 }, 0, "x"],
  AnimTask_GrowAndShrink: generic("pulse", 0, 40, "c"),
  AnimTask_StretchTargetUp: generic("stretch", 1, 28, "c"),
  AnimTask_StretchAttackerUp: generic("stretch", 0, 28, "c"),
  AnimTask_MeditateStretchAttacker: generic("stretch", 0, 60, "c"),
  AnimTask_SquishAndSweatDroplets: (a) => [{ m: "squash", w: who(a[0]), d: 40 }, 40, "s"],
  AnimTask_Withdraw: generic("squash", 0, 50),
  AnimTask_DefenseCurlDeformMon: generic("squash", 0, 40, "c"),
  AnimTask_StockpileDeformMon: generic("pulse", 0, 30, "c"),
  AnimTask_SpitUpDeformMon: generic("squash", 0, 30, "c"),
  AnimTask_SwallowDeformMon: generic("squash", 0, 30, "c"),
  AnimTask_Minimize: generic("shrink", 0, 60),
  AnimTask_AcidArmor: generic("melt", 0, 70),
  AnimTask_Teleport: generic("warp", 0, 50),
  AnimTask_DoubleTeam: generic("blur", 0, 90),
  AnimTask_Splash: (a) => [{ m: "hop", w: who(a[0]), n: a[1] || 3, d: 22 }, (a[1] || 3) * 22, "c"],
  AnimTask_FlailMovement: (a) => [{ m: "sway", w: who(a[0]), v: 0, amp: 16, n: 4, d: 16 }, 64, "s"],
  AnimTask_ThrashMoveMonHorizontal: generic("thrashx", 0, 40, "c"),
  AnimTask_ThrashMoveMonVertical: generic("thrashy", 0, 40, "c"),
  AnimTask_DragonDanceWaver: generic("waver", 0, 70),
  AnimTask_TeeterDanceMovement: generic("waver", 0, 90),
  AnimTask_Rollout: () => [{ m: "charge", w: 0, d: 24 }, 24, "s"],
  AnimTask_AttackerPunchWithTrace: (a) => [{ m: "lunge", w: 0, x: 24, d: 8 }, 16, "s"],
  AnimTask_AttackerStretchAndDisappear: generic("zip", 0, 16, "c"),
  AnimTask_ExtremeSpeedMonReappear: () => [{ m: "fade", w: 0, to: 1, d: 6 }, 6, "c"],
  AnimTask_ExtremeSpeedImpact: () => [{ m: "shake", w: 1, x: 5, y: 0, n: 10, dl: 1 }, 20, "c"],
  AnimTask_SpeedDust: () => [null, 0, "s"],
  AnimTask_FakeOut: () => [{ c: "pal", sel: 1, f: 16, to: 0, col: [248, 248, 248], d: 12 }, 30, "s"],
  AnimTask_TormentAttacker: generic("thrashx", 0, 60),
  AnimTask_OdorSleuthMovement: generic("waver", 0, 40),
  AnimTask_HelpingHandAttackerMovement: generic("hop", 0, 40),
  AnimTask_PainSplitMovement: (a) => [{ m: "squash", w: who(a[0]), d: 30 }, 30, "s"],
  AnimTask_NightShadeClone: generic("pulse", 0, 85),
  AnimTask_NightmareClone: generic("blur", 1, 60),
  AnimTask_TransformMon: generic("blur", 0, 90),
  AnimTask_MonToSubstitute: generic("shrink", 0, 40),
  AnimTask_SmokescreenImpact: () => [
    [0, 1, 2, 3, 4, 5].map((n) => ({ tpl: "gBlackSmokeSpriteTemplate", dt: n * 3, spec: { p: [T, spread(24), spread(14)], v: [spread(6) / 10, -0.5], life: 34, al: 0.85 } })),
    52,
    "s",
  ],
  AnimTask_TraceMonBlended: () => [null, 0, "s"],
  AnimTask_TransparentCloneGrowAndShrink: generic("pulse", 0, 40),
  AnimTask_DeepInhale: generic("stretch", 0, 40, "c"),
  AnimTask_ScaryFace: () => [{ c: "bgover", img: useBg("scary_face"), al: 0.75, d: 12, hold: 40 }, 64, "c"],
  AnimTask_GlareEyeDots: () => [null, 20, "s"],
  AnimTask_RapinSpinMonElevation: generic("hop", 0, 40),
  AnimTask_ShakeAndSinkMon: (a) => [{ m: "sink", w: who(a[0]), d: 50 }, 50, "c"],
  AnimTask_UproarDistortion: generic("waver", 0, 40),
  AnimTask_ExtrasensoryDistortion: generic("waver", 1, 40),
  AnimTask_GrowAndGrayscale: generic("pulse", 0, 40),
  AnimTask_StatusClearedEffect: () => [{ m: "flash", w: 0, col: [248, 248, 248], d: 30 }, 30, "c"],
  AnimTask_BarrageBall: () => [[{ tpl: "gBarrageBallSpriteTemplate", dt: 0, spec: { ...go([A, 12, -8], [T, 0, 0], 40), arc: -44 } }], 44, "c"],
  AnimTask_SkillSwap: () => [null, 30, "s"],
  AnimTask_ImprisonOrbs: () => [null, 40, "s"],
  AnimTask_CreateRaindrops: (a) => [
    Array.from({ length: Math.floor(a[2] / Math.max(1, a[1])) }, (_, n) => {
      const x = Math.round(rnd() * 280),
        y = Math.round(rnd() * 70) - 10;
      return { tpl: "gRainDropSpriteTemplate", dt: n * Math.max(1, a[1]), spec: { ...go([S, x, y], [S, x - 24, y + 48], 12), tail: 6 } };
    }),
    a[2],
    "c",
  ],
  AnimTask_Hail: () => [
    Array.from({ length: 14 }, (_, n) => {
      const x = 40 + Math.round(rnd() * 200);
      return { tpl: "gHailParticleSpriteTemplate", dt: n * 6, spec: { ...go([S, x - 60, -16], [S, x, 60 + Math.round(rnd() * 40)], 18), tail: 4 } };
    }),
    110,
    "c",
  ],
  AnimTask_HazeScrollingFog: () => [{ c: "pal", sel: 1, f: 0, to: 9, col: [200, 200, 216], d: 20, hold: 60 }, 100, "s"],
  AnimTask_LoadSandstormBackground: () => [{ c: "bgover", img: useBg("sandstorm"), al: 0.55, d: 16, hold: 90, vx: -1536, vy: 128 }, 122, "c"],
  AnimTask_CurseStretchingBlackBg: () => [{ c: "pal", sel: 1, f: 0, to: 12, col: [0, 0, 0], d: 20, hold: 60 }, 100, "s"],
  AnimTask_MorningSunLightBeam: () => [{ c: "pal", sel: 1, f: 0, to: 8, col: [248, 248, 200], d: 20, hold: 50 }, 90, "s"],
  AnimTask_HeartsBackground: () => [{ c: "bgover", img: useBg("attract"), al: 0.6, d: 16, hold: 60 }, 92, "c"],
  AnimTask_SpiteTargetShadow: generic("blur", 1, 60),
  AnimTask_DestinyBondWhiteShadow: generic("blur", 1, 60),
  AnimTask_RolePlaySilhouette: generic("pulse", 0, 80),
  AnimTask_WaterSport: () => [
    Array.from({ length: 10 }, (_, n) => ({ tpl: "gSprayWaterDropletSpriteTemplate", dt: n * 5, spec: { ...go([A, 0, -16], [A, spread(60), 30], 30), arc: -50 } })),
    80,
    "s",
  ],
  AnimTask_AirCutterProjectile: () => [null, 20, "s"],
  AnimTask_ShockWaveProgressingBolt: () => [[0, 1, 2, 3, 4, 5].map((n) => ({ tpl: "gSparkElectricitySpriteTemplate", dt: n * 3, spec: { p: [A, 0, 0], mix: (n + 1) / 7, life: 10 } })), 30, "s"],
  AnimTask_ShockWaveLightning: () => [bolt(0, -16), 20, "s"],
  AnimTask_ElectricChargingParticles: (a) => [
    Array.from({ length: Math.max(4, Math.floor(a[1] / Math.max(2, a[3] || 4))) }, (_, n) => {
      const ang = rnd() * Math.PI * 2;
      return { tpl: "gElectricChargingParticlesSpriteTemplate", dt: n * Math.max(2, a[3] || 4), spec: { ...go([sel(a[0]), Math.cos(ang) * 40, Math.sin(ang) * 40], [sel(a[0]), 0, 0], 12), nx: 1 } };
    }),
    a[1],
    "c",
  ],
  AnimTask_FrozenIceCube: () => [{ m: "flash", w: 1, col: [152, 216, 248], d: 40 }, 40, "s"],
  AnimTask_DrillPeckHitSplats: () => [
    [0, 1, 2, 3, 4, 5].map((n) => ({ tpl: "gFlashingHitSplatSpriteTemplate", dt: n * 6, spec: { p: [T, spread(18), spread(14)], aff: 3, end: "aff", hit: 1 } })),
    40,
    "c",
  ],
  AnimTask_CreateSpotlight: () => [{ c: "pal", sel: 1, f: 0, to: 8, col: [0, 0, 0], d: 8, hold: 200 }, 8, "c"],
  AnimTask_RemoveSpotlight: () => [null, 8, "c"],
  AnimTask_MoveHeatWaveTargets: () => [{ m: "sway", w: 1, v: 0, amp: 6, n: 4, d: 20 }, 80, "c"],
  AnimTask_InitMementoShadow: () => [null, 0, "s"],
  AnimTask_MoveAttackerMementoShadow: () => [{ m: "fade", w: 0, to: 0.2, d: 40 }, 40, "s"],
  AnimTask_MoveTargetMementoShadow: () => [{ m: "flash", w: 1, col: [40, 40, 40], d: 40 }, 40, "s"],
  AnimTask_FacadeColorBlend: () => [{ c: "cycle", sel: 2, n: 6, f: 0, to: 10, col: [248, 80, 80], d: 6 }, 40, "c"],
  AnimTask_GrudgeFlames: () => [null, 60, "s"],
  AnimTask_DigDownMovement: (a) => [{ m: "sink", w: 0, d: a[0] ? 10 : 30, stay: 1 }, a[0] ? 10 : 30, "c"],
  AnimTask_DigUpMovement: (a) => [{ m: "rise", w: 0, d: a[0] ? 10 : 20 }, a[0] ? 10 : 20, "c"],
  AnimTask_SkullBashPosition: (a) => [{ m: "tilt", w: 0, deg: a[0] ? 0 : 14, d: 10, mode: a[0] ? 1 : 0 }, 12, "c"],
  AnimTask_SmellingSaltsSquish: () => [{ m: "squash", w: 1, d: 30 }, 30, "c"],
  AnimTask_CreateSmallSolarBeamOrbs: () => [
    Array.from({ length: 14 }, (_, n) => ({ tpl: "gSolarBeamSmallOrbSpriteTemplate", dt: n * 2, spec: { ...go([A, 14, spread(6)], [T, 0, spread(8)], 16) } })),
    44,
    "c",
  ],
};
// Tasks that only prepare state, branch, play sound or tint sprite palettes.
const SILENT =
  /^(SoundTask_|AnimTask_(IsContest|IsTargetPlayerSide|InitAttackerFadeFromInvisible|GetAttackerSide|GetTargetSide|IsHealingMove|Get\w+|Is\w+|StartSinAnimTimer|SetPsychicBackground|StartSlidingBg|AnimateGustTornadoPalette|MusicNotesRainbowBlend|MusicNotesClearRainbowBlend|LoadMusicNotesPals|FreeMusicNotesPals|AllocBackupPalBuffer|CopyPal\w+|FreeBackupPalBuffer|BlendParticle|BlendPalInAndOutByTag|BlendColorCycleByTag|FlashAnimTagWithColor|CycleMagicalLeafPal|RotateAuroraRingColors|HardwarePaletteFade|AlphaFadeIn|MoonlightEndFade|BlendBackground|SetCamouflageBlend|ConversionAlphaBlend|Conversion2AlphaBlend|PositionFissureBgOnBattler|MoveSeismicTossBg|SeismicTossBgAccelerateDownAtEnd|MoveSkyUppercutBg|MementoHandleBg|BlendNonAttackerPalettes|SetAllNonAttackersInvisiblity|SporeDoubleBattle|ShrinkTargetCopy|LeafBlade))/;
// Scrolling tile backgrounds are shown as a tinted backdrop.
const BG = {
  BG_DARK: [[0, 0, 0], 0.8],
  BG_GHOST: [[56, 24, 88], 0.75],
  BG_PSYCHIC: [[168, 72, 200], 0.6],
  BG_IMPACT_OPPONENT: [[40, 40, 48], 0.7],
  BG_IMPACT_PLAYER: [[40, 40, 48], 0.7],
  BG_DRILL: [[40, 40, 48], 0.7],
  BG_HIGHSPEED_OPPONENT: [[40, 48, 96], 0.7],
  BG_HIGHSPEED_PLAYER: [[40, 48, 96], 0.7],
  BG_THUNDER: [[16, 16, 40], 0.8],
  BG_GUILLOTINE_OPPONENT: [[24, 24, 24], 0.8],
  BG_GUILLOTINE_PLAYER: [[24, 24, 24], 0.8],
  BG_ICE: [[136, 200, 240], 0.6],
  BG_COSMIC: [[16, 16, 64], 0.8],
  BG_IN_AIR: [[120, 184, 240], 0.7],
  BG_SKY: [[120, 184, 240], 0.7],
  BG_AURORA: [[72, 160, 200], 0.6],
  BG_FISSURE: [[88, 64, 40], 0.6],
  BG_BUG_OPPONENT: [[96, 136, 48], 0.6],
  BG_BUG_PLAYER: [[96, 136, 48], 0.6],
  BG_SOLAR_BEAM_OPPONENT: [[248, 240, 160], 0.6],
  BG_SOLAR_BEAM_PLAYER: [[248, 240, 160], 0.6],
};

// ------------------------------------------------------------------ compile
const sheets = {},
  ANIMS = [],
  AFFS = [],
  internTable = (table, item) => {
    const key = JSON.stringify(item);
    let i = table.findIndex((t) => t.key === key);
    if (i < 0) i = table.push({ key, item }) - 1;
    return i;
  };
const round = (v) => Math.round(v * 100) / 100;
const point = (p) => p.map((v, i) => (i ? round(v) : v));
function sheetFor(template) {
  const t = templates[template];
  const size = t.oam?.match(/_(\d+)x(\d+)$/);
  if (!t.tileTag || !gfx[t.tileTag]?.png || !size) return null;
  const w = +size[1],
    h = +size[2],
    name = t.tileTag.replace("ANIM_TAG_", "").toLowerCase(),
    key = `${name}_${w}x${h}`;
  sheets[key] ||= { key, tag: t.tileTag, png: gfx[t.tileTag].png, pal: gfx[t.tileTag].pal, w, h };
  return { key, tiles: (w / 8) * (h / 8) };
}
function compileSprite(template, battler, a, t, notes, given) {
  const tpl = templates[template];
  if (!tpl) {
    notes.dropped.add(template);
    return null;
  }
  const control = !given && CONTROL[tpl.callback];
  if (control) {
    const [step, dur] = control(a);
    return { step: { t, ...step }, end: t + dur, grade: "x", target: step.m === "shake" && step.w === 1 };
  }
  const sheet = sheetFor(template);
  if (!sheet) {
    notes.dropped.add(template.replace(/^g|SpriteTemplate$/g, ""));
    return null;
  }
  const make = SPRITES[tpl.callback];
  const spec = given || (make ? make(a, battler) : { p: [battler, 0, 0], g: "s" });
  if (!given && !make) notes.standIn.add(tpl.callback);
  const table = animTables[tpl.anims] || [];
  const anim = frames(table[Math.min(table.length - 1, Math.max(0, spec.anim | 0))], sheet.tiles);
  const affTable = affTables[tpl.affineAnims] || [];
  const aff = affTable.length ? affine(affTable[Math.min(affTable.length - 1, Math.max(0, spec.aff | 0))]) : null;
  const animLength = anim.frames.reduce((n, f) => n + f[1], 0);
  let life = spec.life;
  const travel = spec.q ? (spec.h || 0) + spec.d * (spec.ret ? 2 : 1) + (spec.tail || 0) : 0;
  if (spec.q) life = Math.max(life || 0, travel);
  if (!life) {
    const animEnd = !anim.loop && anim.frames.length > 1 ? animLength : 0;
    const affEnd = aff && !aff.loop ? aff.length : 0;
    life = spec.end === "aff" ? affEnd || animEnd : spec.end === "anim" ? animEnd || affEnd : Math.max(animEnd, affEnd);
    if (!life) life = aff?.loop || anim.loop ? 30 : 20;
  }
  life = Math.max(2, Math.min(240, Math.round(life)));
  const step = { t, s: sheet.key, l: life, p: point(spec.p) };
  const intern = (an) => internTable(ANIMS, an.loop ? [an.frames, 1] : [an.frames]);
  if (spec.frame) step.a = internTable(ANIMS, [[[spec.frame, 1]]]);
  else if (anim.frames.length > 1 || anim.frames[0]?.[0] || anim.frames[0]?.[2]) step.a = intern(anim);
  // AnimWhipHit plays its second table when the attacker is the player's.
  if (spec.side && table[1]) step.a1 = intern(frames(table[1], sheet.tiles));
  if (aff) step.k = internTable(AFFS, aff.loop ? [aff.keys, 1] : [aff.keys]);
  if (spec.q) {
    step.q = point(spec.q);
    step.d = Math.round(spec.d);
  }
  for (const key of ["h", "arc", "arcl", "gr", "ret", "rot", "fl", "vf", "fo", "mix", "al", "over", "nx", "mir", "spin", "hide", "show", "add"])
    if (spec[key]) step[key] = round(spec[key]);
  for (const key of ["sin", "sx", "v", "orb", "tailv"]) if (spec[key]) step[key] = spec[key].map(round);
  return { step, end: t + life, grade: spec.g || "s", target: !!spec.hit && spec.p[0] === 1, sheet: sheet.key };
}
function compile(label, turn) {
  seed = [...label].reduce((n, c) => (n * 31 + c.charCodeAt(0)) & 0xffff, 7) + turn;
  const lines = flow(label, turn);
  const notes = { dropped: new Set(), standIn: new Set(), tasks: new Set(), bg: new Set() };
  const steps = [],
    grades = [],
    used = new Set();
  let t = 0,
    busy = 0,
    impact = null,
    bgEnd = 0,
    serial = 0;
  for (const line of lines) {
    const sp = line.search(/\s/);
    const op = sp < 0 ? line : line.slice(0, sp),
      args = sp < 0 ? [] : splitArgs(line.slice(sp));
    if (op === "delay") t += value(args[0]);
    else if (op === "waitforvisualfinish") t = Math.max(t, busy);
    else if (op === "createsprite") {
      const a = args.slice(3).map(value);
      while (a.length < 10) a.push(0);
      // The cartridge creates every sprite at the target's position; the
      // battler argument only sets draw order. Callbacks then reposition it.
      const made = compileSprite(args[0], 1, a, t, notes);
      serial++;
      if (!made) continue;
      steps.push(made.step);
      grades.push(made.grade);
      if (made.sheet) used.add(made.sheet);
      busy = Math.max(busy, made.end);
      if (made.target && impact === null) impact = t + (made.step.h || 0) + (made.step.q ? made.step.d : 0);
    } else if (op === "createvisualtask") {
      const name = args[0],
        a = args.slice(2).map(value);
      while (a.length < 10) a.push(0);
      if (SILENT.test(name) && !TASKS[name]) continue;
      const task = TASKS[name];
      if (!task) {
        notes.tasks.add(name.replace("AnimTask_", ""));
        grades.push("s");
        continue;
      }
      const [step, dur, grade] = task(a);
      grades.push(grade || "s");
      if ((grade || "s") === "s") notes.tasks.add(name.replace("AnimTask_", ""));
      busy = Math.max(busy, t + (dur || 0));
      if (!step) continue;
      for (const item of Array.isArray(step) ? step : [step]) {
        if (item.tpl) {
          const made = compileSprite(item.tpl, 0, [], t + item.dt, notes, item.spec);
          if (!made) continue;
          steps.push(made.step);
          used.add(made.sheet);
          if (made.target && impact === null) impact = t + item.dt;
        } else {
          steps.push({ t, ...item });
          if (item.m === "shake" && item.w === 1 && impact === null) impact = t;
        }
      }
    } else if (op === "fadetobg" || op === "fadetobgfromset") {
      const id = args[0];
      const [col, alpha] = BG[id] || [[0, 0, 0], 0.6];
      const img = useBg(id);
      // Fissure's crack is drawn at (32, 32) and placed under the target.
      steps.push(img ? { t, c: "bg", img, col, al: 1, d: 12, ...(id === "BG_FISSURE" ? { at: [32, 32] } : {}) } : { t, c: "bg", col, al: alpha, d: 12 });
      notes.bg.add(id.replace("BG_", "").toLowerCase());
      bgEnd = t + 12;
    } else if (op === "waitbgfadein" || op === "waitbgfadeout") t = Math.max(t, bgEnd);
    else if (op === "restorebg") {
      steps.push({ t, c: "bgoff", d: 12 });
      bgEnd = t + 12;
      busy = Math.max(busy, bgEnd);
    }
  }
  t = Math.max(t, busy);
  const F = 1000 / 59.7275;
  const duration = Math.max(500, Math.round(t * F) + 60);
  if (impact === null) impact = Math.round(t * 0.6);
  const order = { x: 0, c: 1, s: 2 };
  const worst = grades.reduce((w, g) => (order[g] > order[w] ? g : w), "x");
  const simplifiedShare = grades.length ? grades.filter((g) => g === "s").length / grades.length : 0;
  let grade = worst === "x" && !notes.dropped.size && !notes.bg.size ? "exact" : "close";
  if (notes.dropped.size || notes.standIn.size || simplifiedShare > 0.34 || !steps.length) grade = "simplified";
  return {
    steps: steps.sort((p, q) => p.t - q.t),
    impact: Math.min(duration - 120, Math.max(120, Math.round(impact * F))),
    duration,
    grade,
    notes,
    sheets: [...used],
  };
}

// --------------------------------------------------------------------- run
const dex = Dex.forGen(3);
const learnable = new Set();
for (const species of dex.species.all()) {
  if (species.num < 1 || species.num > 151 || species.forme) continue;
  const set = await dex.learnsets.get(species.id);
  for (const [move, sources] of Object.entries(set.learnset || {}))
    if (sources.some((s) => s[0] === "3")) learnable.add(move);
}
const moves = [...learnable].map((id) => dex.moves.get(id)).sort((p, q) => p.num - q.num);
// Kept for the existing Playwright spec, which checks these three values.
const KIND = { vinewhip: "whip", ember: "fire", watergun: "water" };
const table = {},
  rows = [];
for (const move of moves) {
  const label = moveTable[move.num];
  if (!label || !labels[label]) throw Error(`No cartridge script for ${move.name}`);
  const charge = !!move.flags.charge;
  const main = compile(label, charge ? 1 : 0);
  const entry = {
    script: label,
    kind: KIND[move.id] || (move.category === "Status" ? "status" : main.steps.some((s) => s.m === "lunge" || s.m === "slide" || s.m === "windup") ? "contact" : "ranged"),
    grade: main.grade,
    impact: main.impact,
    duration: main.duration,
    steps: main.steps,
  };
  // Curse has two scripts: the Ghost one (nail and spirit) and the stat one.
  if (move.id === "curse") {
    const stats = compile(label, 1);
    entry.ghost = { impact: entry.impact, duration: entry.duration, steps: entry.steps };
    Object.assign(entry, { impact: stats.impact, duration: stats.duration, steps: stats.steps });
  }
  // Multi-hit moves replay their animation for each hit (most hits possible).
  if (move.multihit) entry.hits = Array.isArray(move.multihit) ? move.multihit[1] : move.multihit;
  let prepare;
  if (charge) {
    prepare = compile(label, 0);
    entry.prepare = { duration: prepare.duration, steps: prepare.steps };
    // The user is out of sight between the two turns.
    if (["fly", "dig", "dive", "bounce"].includes(move.id)) entry.vanish = true;
  }
  table[move.id] = entry;
  const note = [];
  const all = [main, ...(prepare ? [prepare] : [])];
  const join = (key) => [...new Set(all.flatMap((r) => [...r.notes[key]]))];
  if (join("bg").length) note.push(`${join("bg").join(", ")} background from the cartridge art (no palette cycling)`);
  if (join("standIn").length) note.push(`stand-in motion for ${join("standIn").join(", ")}`);
  if (join("tasks").length) note.push(`tasks approximated or left out: ${join("tasks").join(", ")}`);
  if (join("dropped").length) note.push(`sprites left out: ${join("dropped").join(", ")}`);
  if (move.id === "curse") note.push("Ghost-type users (Gastly line) play the Ghost script, others the stat script");
  if (entry.hits) note.push("plays once for each hit");
  if (entry.vanish) note.push("user stays hidden between its two turns");
  if (charge) note.push("two-turn move: charge turn and attack turn are separate timelines");
  rows.push({ num: move.num, name: move.name, label, grade: main.grade, steps: main.steps.length, ms: main.duration, note: note.join("; ") });
}
const usedSheets = new Set(Object.values(table).flatMap((e) => [...e.steps, ...(e.prepare?.steps || []), ...(e.ghost?.steps || [])].map((s) => s.s).filter(Boolean)));
const sheetList = Object.values(sheets).filter((s) => usedSheets.has(s.key)).sort((p, q) => p.key.localeCompare(q.key));
writeFileSync(
  here("../src/move-animation-data.json"),
  JSON.stringify({
    source: `https://github.com/pret/pokeemerald/blob/${commit}/data/battle_anim_scripts.s`,
    sheets: Object.fromEntries(sheetList.map((s) => [s.key, [s.w, s.h]])),
    backgrounds: [...backgrounds].map((id) => bgTable[id].key).sort(),
    anims: ANIMS.map((a) => a.item),
    affines: AFFS.map((a) => a.item),
    moves: table,
  }) + "\n",
);
writeFileSync(here("./move-animation-sheets.json"), JSON.stringify(sheetList, null, 1) + "\n");
writeFileSync(
  here("./move-animation-backgrounds.json"),
  JSON.stringify([...backgrounds].map((id) => bgTable[id]).sort((p, q) => p.key.localeCompare(q.key)), null, 1) + "\n",
);
const count = (g) => rows.filter((r) => r.grade === g).length;
writeFileSync(
  here("../MOVE-ANIMATIONS.md"),
  `# Battle move animations

Generated by \`scripts/build-move-animations.mjs\` from the pinned Emerald decomp
(\`${commit.slice(0, 7)}\`, \`data/battle_anim_scripts.s\`). Do not edit by hand: change
the generator and run \`npm run data:move-animations\`.

Every move a Kanto Pokémon can learn in Gen 3 (${rows.length} moves) has its own entry in
\`src/move-animation-data.json\`, built from that move's cartridge script: the same
sprites, start times, durations and Pokémon movements, replayed by
\`src/move-animation-player.js\`.

"How close" describes how the script was translated, not a side-by-side
comparison with a cartridge recording:

- **exact** (${count("exact")}): every sprite and task in the script maps onto a renderer
  primitive that follows the cartridge maths (position, velocity, duration, frames).
- **close** (${count("close")}): same sprites and timing, but at least one part is approximated
  (for example a random spread, a curved path, or a background without its palette cycling).
- **simplified** (${count("simplified")}): part of the script uses a stand-in (a generic squash,
  blur or pulse of the Pokémon, a simplified particle path), or a sprite/task is left out.
  The note says which.

Not reproduced for any move: per-sprite palette cycling, GBA alpha-blend windows,
palette cycling on move backgrounds, and double-battle targeting. Move backgrounds are
the cartridge's own tile art and scroll at the script's speed.
Sound is handled separately by \`playMoveEffect\`.

| # | Move | Cartridge script | How close | Length | Notes |
|---|------|------------------|-----------|--------|-------|
${rows.map((r) => `| ${r.num} | ${r.name} | \`${r.label}\` | ${r.grade} | ${(r.ms / 1000).toFixed(1)}s | ${r.note} |`).join("\n")}
`,
);
console.log(`${rows.length} moves: ${count("exact")} exact, ${count("close")} close, ${count("simplified")} simplified; ${sheetList.length} sheets; ${ANIMS.length} frame tables; ${AFFS.length} affine tables.`);
