import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import font from "./emerald-battle-font.json";
import { clearStatusPadding } from "./status-art.js";

const art = import.meta.env.BASE_URL + "emerald/battle/hud/";
// Battles in Johto places use Heart & Soul's Gen IV-style interface (hud/johto/); friend battles and Kanto use Emerald's.
export const BattleThemeContext = createContext(null);
const sets = {};
export function loadArt(theme = null) {
  const folder = theme === "johto" ? art + "johto/" : art;
  return (sets[theme || "emerald"] ??= Promise.all(
    [
      "player",
      "opponent",
      "hp",
      "hp-colors",
      "exp",
      "status",
      "dialogue",
      "normal",
      "small",
    ].map(async (name) => {
      const image = new Image();
      image.src = folder + name + ".png";
      await image.decode();
      if (name === "status") {
        const clean = document.createElement("canvas");
        clean.width = image.naturalWidth;
        clean.height = image.naturalHeight;
        const ctx = clean.getContext("2d");
        ctx.drawImage(image, 0, 0);
        const pixels = ctx.getImageData(0, 0, clean.width, clean.height);
        clearStatusPadding(pixels.data, clean.width, clean.height);
        ctx.putImageData(pixels, 0, 0);
        return [name, clean];
      }
      return [name, image];
    }),
  ).then(Object.fromEntries));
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
  useLayoutEffect(() => {
    if (!assets) return;
    const ctx = ref.current.getContext("2d");
    ctx.clearRect(0, 0, width, height);
    draw(ctx, assets);
  }, [assets, draw, width, height]);
  return <canvas ref={ref} width={width} height={height} aria-hidden="true" />;
}

const glyphFor = (char) => font.charmap[char] ?? font.charmap["?"];
const advance = (char, face) => font.widths[face][glyphFor(char)];
const measure = (text, face) =>
  [...text].reduce((width, char) => width + advance(char, face), 0);
function print(ctx, assets, text, x, y, face, limit = Infinity) {
  for (const char of text) {
    const id = glyphFor(char);
    const w = advance(char, face);
    if (x + w > limit) break;
    ctx.drawImage(
      assets[face],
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
  const lines = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? line + " " + word : word;
      if (line && measure(next, "normal") > 208) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  lines
    .slice(0, 2)
    .forEach((line, index) =>
      print(ctx, assets, line, 16, 9 + index * 16, "normal", 224),
    );
}

function tile(ctx, source, sx, sy, x, y, width = 8) {
  ctx.drawImage(source, sx, sy, width, 8, x, y, width, 8);
}
export function drawHealth(
  ctx,
  assets,
  { mon, opponent, hp, level, progress, owned = false, compact = false },
) {
  // `compact` (your own Pokémon when there is no EXP to show) leaves off the EXP strip under the box.
  if (compact && !opponent) ctx.drawImage(assets.player, 0, 0, 128, 34, 0, 0, 128, 34);
  else ctx.drawImage(opponent ? assets.opponent : assets.player, 0, 0);
  const levelText = "㏒" + level;
  const levelX = (opponent ? 88 : 98) - measure(levelText, "small");
  const name = (mon.name || mon.species).toUpperCase();
  const gender = /[♀♂]$/.test(name) ? "" : { M: "♂", F: "♀" }[mon.gender] || "";
  print(ctx, assets, name + gender, opponent ? 8 : 16, 3, "small", levelX);
  print(ctx, assets, levelText, levelX, 3, "small");
  const status = ["psn", "par", "slp", "frz", "brn"].indexOf(
    mon.status === "tox" ? "psn" : mon.status,
  );
  if (opponent && owned && status === -1) {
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
  const healthX = opponent ? 24 : 32;
  const filled = hp > 0 ? Math.max(1, Math.floor((48 * hp) / mon.maxhp)) : 0;
  if (status === -1) tile(ctx, assets.hp, 8, 0, healthX, 16, 16);
  for (let i = 0; i < 6; i++) {
    const pixels = Math.max(0, Math.min(8, filled - i * 8));
    const green = filled > 24 || pixels === 0;
    const source = green ? assets.hp : assets["hp-colors"];
    const offset = green ? 3 : filled > 9 ? 0 : 9;
    tile(ctx, source, (offset + pixels) * 8, 0, healthX + 16 + i * 8, 16);
  }

  const drawStatus = () => {
    if (status === -1) return;
    const x = opponent ? 8 : 16;
    // Restore this whole label slot from the current HUD skin. Transparent
    // edges of the status tile must never reveal HP-label/marker fragments.
    const base = opponent ? assets.opponent : assets.player;
    const width = healthX + 16 - x;
    ctx.drawImage(base, x, 15, width, 9, x, 15, width, 9);
    tile(ctx, assets.status, 0, status * 8, x, 16, 24);
    // The HP label normally supplies the rounded left end of the track.
    // Replace just that cap after clearing the label, leaving a full gap
    // between the status tile and the 48-pixel HP fill.
    tile(ctx, assets.hp, 8, 0, healthX + 13, 16, 3);
  };
  if (opponent) { drawStatus(); return; }
  const hpText = `${hp}/${mon.maxhp}`;
  print(ctx, assets, hpText, 96 - measure(hpText, "small"), 20, "small");
  const exp = level >= 100 ? 0 : Math.floor((progress * 64) / 100);
  for (let i = 0; i < 8 && !compact; i++)
    tile(
      ctx,
      assets.exp,
      Math.max(0, Math.min(8, exp - i * 8)) * 8,
      0,
      32 + i * 8,
      32,
    );
  drawStatus();
}
