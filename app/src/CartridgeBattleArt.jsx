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
  { mon, opponent, hp, level, progress, owned = false, compact = false, doubles = false },
) {
  if (doubles) {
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
  // The HP label and bar sit at healthX. With a status (PSN, PAR, SLP...) the chip goes in the free space to the left of the
  // label and the label and bar move right by the width that leaves, so everything is visible and fits the box exactly.
  const healthBase = opponent ? 24 : 32;
  const statusShift = status === -1 ? 0 : 3;
  const healthX = healthBase + statusShift;
  const filled = hp > 0 ? Math.max(1, Math.floor((48 * hp) / mon.maxhp)) : 0;
  tile(ctx, assets.hp, 8, 0, healthX, 16, 16);
  for (let i = 0; i < 6; i++) {
    const pixels = Math.max(0, Math.min(8, filled - i * 8));
    const green = filled > 24 || pixels === 0;
    const source = green ? assets.hp : assets["hp-colors"];
    const offset = green ? 3 : filled > 9 ? 0 : 9;
    tile(ctx, source, (offset + pixels) * 8, 0, healthX + 16 + i * 8, 16);
  }
  const drawStatus = () => {
    if (status === -1) return;
    // The pill is 20 pixels of its 24-pixel tile. There are 24 between the box's inside edge (x 3 for a foe, 11 for yours)
    // and the HP label, so it sits 2 in: the same gap on both sides.
    tile(ctx, assets.status, 0, status * 8, opponent ? 5 : 13, 16, 24);
  };
  if (opponent) { drawStatus(); return; }
  // Your HP numbers are not shown in a double battle.
  if (!doubles) {
    const hpText = `${hp}/${mon.maxhp}`;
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
  drawStatus();
}
