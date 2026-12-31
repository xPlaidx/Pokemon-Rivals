import { statusColors } from "./battle-hud.js";
import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import font from "./emerald-battle-font.json";
import platinumFont from "./platinum-battle-font.json";
import { SPARKLE, SHINY_COLOR, SHINY_SPARKLES } from "./shiny-glyph";

const art = import.meta.env.BASE_URL + "emerald/battle/hud/";
// Battles in Johto places use Heart & Soul's Gen IV-style interface (hud/johto/); friend battles and Kanto use Emerald's.
export const BattleThemeContext = createContext(null);
const sets = {};
export function loadArt(theme = null) {
  const folder = theme ? `${art}${theme}/` : art;
  const key = theme || "emerald";
  const names = theme === "sinnoh"
    ? ["player", "opponent", "player-doubles", "dialogue", "dialogue-font", "name-font", "parts", "digits"]
    : ["player", "opponent", "hp", "hp-colors", "exp", "dialogue", "normal", "small",
        ...(theme === "johto" ? ["player-doubles", "opponent-doubles"] : [])];
  return (sets[key] ??= Promise.all(
    names.map(async (name) => {
      const image = new Image();
      image.src = folder + name + ".png";
      await image.decode();
      return [name, image];
    }),
  ).then((entries) => ({ ...Object.fromEntries(entries), theme })).catch((error) => {
    delete sets[key];
    throw error;
  }));
}
// The team-balls tray (Emerald's own status summary bar and ball tiles), the same in every theme.
let trayArt;
export function loadTrayArt() {
  return (trayArt ??= Promise.all(
    ["ball-bar", "ball-display"].map(async (name) => {
      const image = new Image();
      image.src = art + name + ".png";
      await image.decode();
      return [name, image];
    }),
  ).then(Object.fromEntries));
}

export function CartridgeCanvas({ width, height, draw }) {
  const ref = useRef(null);
  const [assets, setAssets] = useState(null);
  const theme = useContext(BattleThemeContext);
  useEffect(() => {
    let mounted = true;
    loadArt(theme)
      .then((loaded) => mounted && setAssets(loaded))
      .catch(console.error);
    return () => {
      mounted = false;
    };
  }, [theme]);
  // Keep the canvas mounted through status changes. WebKit can discard
  // its backing store while the app is backgrounded.
  const paint = useRef(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    paint.current = () => {
      const ctx = canvas?.getContext("2d");
      if (!ctx || ctx.isContextLost?.()) return;
      ctx.clearRect(0, 0, width, height);
      if (assets?.theme === theme) draw(ctx, assets);
    };
    paint.current();
  }, [assets, draw, width, height, theme]);
  useEffect(() => {
    const canvas = ref.current;
    const repaint = () => { if (!document.hidden) paint.current?.(); };
    canvas.addEventListener("contextrestored", repaint);
    document.addEventListener("visibilitychange", repaint);
    window.addEventListener("pageshow", repaint);
    return () => {
      canvas.removeEventListener("contextrestored", repaint);
      document.removeEventListener("visibilitychange", repaint);
      window.removeEventListener("pageshow", repaint);
    };
  }, []);
  return <canvas ref={ref} width={width} height={height} aria-hidden="true" />;
}

// `face` "platinum" is Platinum's message font (Sinnoh dialogue); the others are Emerald's.
const fontOf = (face) => (face === "platinum" || face === "system" ? platinumFont : font);
const sheetOf = (assets, face) => face === "platinum" ? assets["dialogue-font"] : face === "system" ? assets["name-font"] : assets[face];
const glyphFor = (char, face) => fontOf(face).charmap[char] ?? fontOf(face).charmap["?"];
const advance = (char, face) => fontOf(face).widths[face === "platinum" ? "normal" : face][glyphFor(char, face)];
const measure = (text, face) =>
  [...text].reduce((width, char) => width + advance(char, face), 0);
// The app's Shiny glyph (three sparkles, see shiny-glyph.js) after the name of a shiny Pokémon, so a shiny is marked for the whole
// battle and not only while its entrance sparkles. Left off when the name leaves no room before the level.
const GLYPH = 10;
const sparkle = typeof Path2D === "function" ? new Path2D(SPARKLE) : null;
function shinyStar(ctx, name, x, y, limit, face = "small") {
  const at = x + measure(name, face) + 2;
  if (!sparkle || at + GLYPH > limit) return;
  ctx.save();
  ctx.translate(at, y);
  ctx.scale(GLYPH / 24, GLYPH / 24);
  ctx.fillStyle = SHINY_COLOR;
  for (const [dx, dy, k] of SHINY_SPARKLES) {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(k, k);
    ctx.fill(sparkle);
    ctx.restore();
  }
  ctx.restore();
}
function print(ctx, assets, text, x, y, face, limit = Infinity) {
  for (const char of text) {
    const id = glyphFor(char, face);
    const w = advance(char, face);
    if (x + w > limit) break;
    ctx.drawImage(
      sheetOf(assets, face),
      (id % 16) * 16,
      Math.floor(id / 16) * 16,
      w,
      16,
      x,
      y,
      w,
      16,
    );
    x += w;
  }
}

export function drawDialogue(ctx, assets, text) {
  ctx.drawImage(assets.dialogue, 0, 0);
  // Platinum's text window is 27 tiles (216 px) wide inside its frame, starting 2 tiles in and 1 down.
  const platinum = assets.theme === "sinnoh";
  const face = platinum ? "platinum" : "normal";
  const [left, top, wrap] = platinum ? [16, 8, 216] : [16, 9, 208];
  const lines = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? line + " " + word : word;
      if (line && measure(next, face) > wrap) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  lines
    .slice(0, 2)
    .forEach((line, index) =>
      print(ctx, assets, line, left, top + index * 16, face, left + wrap),
    );
}

function tile(ctx, source, sx, sy, x, y, width = 8) {
  ctx.drawImage(source, sx, sy, width, 8, x, y, width, 8);
}
// Tile destinations follow Platinum healthbox.c's VRAM transfer tables.
// Each half is one 64×64 object; the imported image removes 12 top rows.
const SINNOH = {
  opponent: { name: 8, level: 72, hp: 56, status: 16 },
  player: { name: 24, level: 88, hp: 72, status: 32 },
  doubles: { name: 16, level: 80, hp: 64, status: 24 },
};
// A single live label, independent of the HP animation and canvas cache.
// Use the health box coordinate system so the pill scales with every slot.
export function HealthStatus({ status, theme, opponent, doubles, height }) {
  const sinnoh = theme === "sinnoh";
  const slot = opponent ? SINNOH.opponent : doubles ? SINNOH.doubles : SINNOH.player;
  const x = sinnoh ? slot.status : opponent ? 4 : 12;
  const y = sinnoh ? 20 : 16;
  const width = sinnoh ? 23 : 19;
  return (
    <svg aria-hidden="true" data-status-pill={status} viewBox={`0 0 128 ${height}`}
      style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "auto",
        pointerEvents: "none", transform: "translateX(var(--health-offset, 0%))" }}>
      <rect x={x} y={y} width={width} height="8" rx="3" fill={statusColors[status]} />
      <text x={x + width / 2} y={y + 6.5} textAnchor="middle" fill="#ffffde" stroke="#25221b" strokeWidth=".22" paintOrder="stroke"
        fontFamily="Arial, sans-serif" fontWeight="bold" fontSize="7"
        textLength={width - 4} lengthAdjust="spacingAndGlyphs">{status.toUpperCase()}</text>
    </svg>
  );
}

function platinumNumber(ctx, assets, number, x, y, rightAlign = false) {
  const chars = String(Math.max(0, number));
  let dest = x + (rightAlign ? (3 - chars.length) * 8 : 0);
  for (const digit of chars) {
    tile(ctx, assets.digits, Number(digit) * 8, 0, dest, y);
    dest += 8;
  }
}

function drawSinnohHealth(ctx, assets, { mon, opponent, hp, level, progress, owned, compact, doubles }) {
  const at = opponent ? SINNOH.opponent : doubles ? SINNOH.doubles : SINNOH.player;
  const box = opponent ? assets.opponent : doubles ? assets["player-doubles"] : assets.player;
  ctx.drawImage(box, 0, 0);

  const rawName = mon.name || mon.species;
  const gender = mon.gender === "F" ? 60 : mon.gender === "M" ? 62 : 64;
  const end = at.level - 1;
  const nameBudget = end - at.name - (mon.shiny ? GLYPH + 2 : 0);
  let name = rawName;
  if (measure(name, "system") > nameBudget) {
    while (name.length && measure(name + "…", "system") > nameBudget) name = name.slice(0, -1);
    name += "…";
  }
  print(ctx, assets, name, at.name, 4, "system", end);
  if (mon.shiny) shinyStar(ctx, name, at.name, 5, end, "system");
  tile(ctx, assets.parts, gender * 8, 0, at.level, 4, 16);
  tile(ctx, assets.parts, (gender + 12) * 8, 0, at.level, 12, 16);
  platinumNumber(ctx, assets, level, at.level + 16, 8);

  const filled = hp > 0 && mon.maxhp > 0 ? Math.min(48, Math.max(1, Math.floor((48 * hp) / mon.maxhp))) : 0;
  const colour = filled > 24 ? 2 : filled > 9 ? 11 : 20;
  for (let i = 0; i < 6; i++) {
    const pixels = Math.max(0, Math.min(8, filled - i * 8));
    tile(ctx, assets.parts, (colour + pixels) * 8, 0, at.hp + i * 8, 20);
  }
  tile(ctx, assets.parts, 38 * 8, 0, at.status, 20, 24);
  if (opponent && owned) tile(ctx, assets.parts, 59 * 8, 0, 8, 20);
  if (opponent || doubles) return;

  if (mon.publicHp) print(ctx, assets, `${hp}%`, 76, 28, "system");
  else {
    platinumNumber(ctx, assets, hp, 64, 28, true);
    tile(ctx, assets.parts, 69 * 8, 0, 88, 28);
    platinumNumber(ctx, assets, mon.maxhp, 96, 28);
  }
  const exp = compact || level >= 100 ? 0 : Math.floor((progress * 96) / 100);
  for (let i = 0; i < 12; i++) {
    const pixels = Math.max(0, Math.min(8, exp - i * 8));
    tile(ctx, assets.parts, (29 + pixels) * 8, 0, 24 + i * 8, 36);
  }
}

// A three-way battle's opponent boxes have no pointer (the box art's wedge or arrow, which points at a Pokémon that is not
// where it points here) and sit centred over their Pokémon: draw the box, find its body (the columns that are mostly filled;
// a pointer fills only a few rows), clear everything outside it and move it to the middle of the canvas.
export function trimToBox(ctx) {
  const { width, height } = ctx.canvas;
  const image = ctx.getImageData(0, 0, width, height);
  const filled = Array.from({ length: width }, (_, x) => {
    let n = 0;
    for (let y = 0; y < height; y++) if (image.data[(y * width + x) * 4 + 3] > 0) n++;
    return n;
  });
  const wide = filled.map((n) => n >= Math.max(...filled) * 0.6);
  const left = wide.indexOf(true),
    right = wide.lastIndexOf(true);
  if (left < 0) return;
  ctx.clearRect(0, 0, width, height);
  const offset = Math.round((width - (right - left + 1)) / 2) - left;
  ctx.putImageData(image, offset, 0, left, 0, right - left + 1, height);
  // Three-trainer battles center the trimmed foe card, including its label.
  ctx.canvas.parentElement?.style.setProperty("--health-offset", `${100 * offset / width}%`);
}
export function drawHealth(ctx, assets, options) {
  drawHealthBox(ctx, assets, options);
  if (options.trim) trimToBox(ctx);
}
function drawHealthBox(
  ctx,
  assets,
  { mon, opponent, hp, level, progress, owned = false, compact = false, doubles = false },
) {
  if (assets.theme === "sinnoh") return drawSinnohHealth(ctx, assets, { mon, opponent, hp, level, progress, owned, compact, doubles });
  if (doubles && assets.theme === "johto") ctx.drawImage(assets[opponent ? "opponent-doubles" : "player-doubles"], 0, 0);
  else if (doubles) {
    // A double battle's boxes are all the same size and stack with no shadow underneath: just the box and a small wedge at
    // the bottom of the outer side (right for a foe, left for yours). Yours is the foe's box moved in to leave room for it.
    // The wedge is the box art's own shadow colour, drawn first so the box covers where they meet.
    for (let row = 0; row < 9; row++) {
      const reach = Math.min(row + 1, 8),
        x = opponent ? 89 : 9 - reach;
      ctx.drawImage(assets.opponent, 40, 28, 1, 1, x, 18 + row, reach + 4, 1);
    }
    ctx.drawImage(assets.opponent, 0, 0, 93, 27, opponent ? 0 : 8, 0, 93, 27);
    if (!opponent) {
      // The foe art is only fully rounded on its left. Your open side is the right, so give it the same two corners, mirrored.
      ctx.save();
      ctx.translate(101, 0);
      ctx.scale(-1, 1);
      for (const y of [2, 22]) {
        ctx.clearRect(0, y, 8, 5);
        ctx.drawImage(assets.opponent, 1, y, 8, 5, 0, y, 8, 5);
      }
      ctx.restore();
    }
  }
  // `compact` (your own Pokémon when there is no EXP to show) leaves off the EXP strip under the box.
  else if (compact && !opponent) ctx.drawImage(assets.player, 0, 0, 128, 34, 0, 0, 128, 34);
  else ctx.drawImage(opponent ? assets.opponent : assets.player, 0, 0);
  const levelText = "㏒" + level;
  const levelX = (opponent ? 88 : 98) - measure(levelText, "small");
  const name = (mon.name || mon.species).toUpperCase();
  const gender = /[♀♂]$/.test(name) ? "" : { M: "♂", F: "♀" }[mon.gender] || "";
  print(ctx, assets, name + gender, opponent ? 8 : 16, 3, "small", levelX);
  if (mon.shiny) shinyStar(ctx, name + gender, opponent ? 8 : 16, 4, levelX);
  print(ctx, assets, levelText, levelX, 3, "small");
  if (opponent && owned) {
    // Pokédex "already caught" marker: a tiny Poké Ball at the start of the HP row.
    const bx = 9,
      by = 15;
    const px = (x, y, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(bx + x, by + y, 1, 1);
    };
    const rows = [
      "..kkkk..",
      ".krrrrk.",
      "krrrrrrk",
      "kkkwwkkk",
      "kwwkkwwk",
      "kwwwwwwk",
      ".kwwwwk.",
      "..kkkk..",
    ];
    const colors = { k: "#202020", r: "#e03838", w: "#f8f8f8" };
    rows.forEach((row, y) =>
      [...row].forEach((c, x) => c !== "." && px(x, y, colors[c])),
    );
  }
  // The HP label and bar are always in the same place, so a status never pushes the bar past the box.
  const healthX = opponent ? 24 : 32;
  const filled = hp > 0 ? Math.max(1, Math.floor((48 * hp) / mon.maxhp)) : 0;
  tile(ctx, assets.hp, 8, 0, healthX, 16, 16);
  for (let i = 0; i < 6; i++) {
    const pixels = Math.max(0, Math.min(8, filled - i * 8));
    const green = filled > 24 || pixels === 0;
    const source = green ? assets.hp : assets["hp-colors"];
    const offset = green ? 3 : filled > 9 ? 0 : 9;
    tile(ctx, source, (offset + pixels) * 8, 0, healthX + 16 + i * 8, 16);
  }
  if (opponent) return;
  // Your HP numbers are not shown in a double battle.
  if (!doubles) {
    const hpText = mon.publicHp ? `${hp}%` : `${hp}/${mon.maxhp}`;
    print(ctx, assets, hpText, 96 - measure(hpText, "small"), 20, "small");
  }
  const exp = level >= 100 ? 0 : Math.floor((progress * 64) / 100);
  for (let i = 0; i < 8 && !compact && !doubles; i++)
    tile(
      ctx,
      assets.exp,
      Math.max(0, Math.min(8, exp - i * 8)) * 8,
      0,
      32 + i * 8,
      32,
    );
}
