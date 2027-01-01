import { useAvatar, avatarPortrait } from "./avatar";
import React, { createContext, useContext, useEffect, useState } from "react";
import { spriteUrl, spriteKey, preferredSpriteStyle, spriteStyleFor } from "./sprites";
import { formSpecies, speciesWithForm } from "../shared/forms.js";
import bounds from "./sprite-bounds.json";
import { visualItemUrl } from "./visual-assets";

// Battle screens sit inside <RegionSprites>: their Pokémon follow the region's art (Gen 1-3 style until Sinnoh).
const ForcedStyle = createContext(null);
export const RegionSprites = ({ style = "gen3", children }) => <ForcedStyle.Provider value={style}>{children}</ForcedStyle.Provider>;
export function useSpriteStyle() {
  const forced = useContext(ForcedStyle);
  const [preferred, setPreferred] = useState(preferredSpriteStyle);
  useEffect(() => {
    const update = () => setPreferred(preferredSpriteStyle());
    window.addEventListener("rivals:preferences", update);
    window.addEventListener("rivals:visual-region", update);
    return () => { window.removeEventListener("rivals:preferences", update); window.removeEventListener("rivals:visual-region", update); };
  }, []);
  return forced || preferred;
}

// A Pokémon fitted into a small tile: its visible art is centred and sized to fit with an even margin
// (pad, in tile pixels), so big and small Pokémon both stay clear of the edges.
export function FitSprite({ species: base = "Bulbasaur", form, gender, size = 64, pad = 8, shiny = false }) {
  const species = gender === "F" ? `${formSpecies(base, form)}-Female` : formSpecies(base, form);
  const style = spriteStyleFor(species, useSpriteStyle());
  const bb = bounds[`${style === "gen4" ? "4" : ""}${shiny ? "s" : "n"}:${spriteKey(species, { style }).split("/")[1]}`] || [16, 16, 80, 80];
  const w = bb[2] - bb[0],
    h = bb[3] - bb[1],
    cx = (bb[0] + bb[2]) / 2,
    cy = (bb[1] + bb[3]) / 2,
    // The art must fit in (size - 2 * pad) pixels; the viewBox covers the whole tile.
    side = (Math.max(w, h) * size) / Math.max(1, size - 2 * pad);
  return (
    <svg
      className="sprite fit-sprite"
      width={size}
      height={size}
      viewBox={`${cx - side / 2} ${cy - side / 2} ${side} ${side}`}
      role="img"
      aria-label={`${shiny ? "Shiny " : ""}${speciesWithForm(base, form)}`}
    >
      <image href={spriteUrl(species, { shiny, style })} width="96" height="96" />
    </svg>
  );
}
export function Sprite({
  species: base = "Bulbasaur",
  form,
  gender,
  size = 72,
  back = false,
  shiny = false,
}) {
  const species = gender === "F" ? `${formSpecies(base, form)}-Female` : formSpecies(base, form);
  const style = spriteStyleFor(species, useSpriteStyle());
  return (
    <svg
      className="sprite"
      width={size}
      height={size}
      // Gen 4 pictures use an 80 px frame, Gen 3 a 64 px one.
      viewBox={style === "gen4" ? "8 8 80 80" : "16 16 64 64"}
      role="img"
      aria-label={`${shiny ? "Shiny " : ""}${speciesWithForm(base, form)}${back ? " back view" : ""}`}
    >
      <image
        href={spriteUrl(species, { back, shiny, style })}
        width="96"
        height="96"
      />
    </svg>
  );
}

const MAPS = {
  forest: {
    file: "forest",
    width: 768,
    height: 704,
    hero: "96 224 320 240",
    thumb: "160 96 160 240",
  },
  coast: {
    file: "coast",
    width: 640,
    height: 1008,
    hero: "112 224 320 240",
    thumb: "160 96 176 288",
  },
  cave: {
    file: "cave",
    width: 672,
    height: 240,
    hero: "176 0 320 240",
    thumb: "208 0 120 240",
  },
};
export function Landscape({ region = "forest", hero = false }) {
  const m = MAPS[region] || MAPS.forest;
  return (
    <svg
      className="emerald-scene"
      viewBox={hero ? m.hero : m.thumb}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <image
        href={`${import.meta.env.BASE_URL}emerald/maps/${m.file}.png`}
        width={m.width}
        height={m.height}
      />
    </svg>
  );
}
export const iconPaths = {
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2",
  research: "m8 3 8 0 M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3 M8 15h8",
  journal: "M5 3h14v18H5z M8 7h8 M8 11h8 M8 15h5",
  lock: "M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3",
  check: "m5 12 4 4L19 6",
  stairs: "M3 20v-5h6v-5h6V5h6v15z",
  search: "M16 16l5 5 M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z",
  muted: "M4 9h4l5-4v14l-5-4H4z M16 9l5 6m0-6-5 6",
  sound: "M4 9h4l5-4v14l-5-4H4z M17 8q5 4 0 8",
  back: "M19 12H5 M11 6l-6 6 6 6",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7 M20 4v7h-7",
  pokedex:
    "M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2 M8 3v18 M11 7h6v5h-6z M11 16h2 M16 16h1 M6 7v2",
  settings:
    "M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  handshake:
    "m3 7 4-2 5 3 5-3 4 2-2 9-4 3-3-2-3 1-6-5z M8 9l4-1 4 5 M9 14l4 4 M12 12l5 5",

  home: "M3 10.5 12 3l9 7.5 M5 9v11h5v-6h4v6h5V9 M16 4h3v4",
  collection:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h6m6 0h6 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M7 6.5 8.5 6",
  explore:
    "M9 4 3 6v15l6-2 6 2 6-2V4l-6 2-6-2 M9 4v15 M15 6v15 M6 10v4 M18 9v4",
  friends:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
  battle:
    "M4 3h4l11 11-4 4L4 7V3 M20 3h-4l-4 4 M20 3v4l-5 5 M5 14l5 5 M14 14l5 5 M3 21l4-4 M17 17l4 4 M3 18l3 3 M18 21l3-3",
  // Poké Mart: a little shop front with an awning.
  mart: "M4 9l1.5-5h13L20 9 M4 9a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0 2.67 2.67 0 0 0 5.33 0 M5 11.5V20h14v-8.5 M10 20v-5h4v5",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z",
  // A satchel: strap across the top, a flap over the body and a buckle.
  bag: "M9 7V6a3 3 0 0 1 6 0v1 M5 10c0-1.7 1.3-3 3-3h8c1.7 0 3 1.3 3 3v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z M5 11c1.6 3.2 4.4 4.6 7 4.6s5.4-1.4 7-4.6 M12 15.6V18",
  arrow: "M5 12h14 M13 6l6 6-6 6",
  ticket: "M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z M15 6v12",
  close: "m6 6 12 12 M6 18 18 6",
  plus: "M12 5v14 M5 12h14",
  copy: "M9 9h10v10H9z M5 15V5h10",
  trash: "M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6",
  pencil: "M4 20l1-5L16 4l4 4L9 19z M14 6l4 4",
  fishing: "M3 21 16 3 M3 21l4-1 1-4 M16 3l5 5v9a3 3 0 0 1-6 0v-2l2 2",
  gift: "M4 9h16v4H4z M5 13h14v8H5z M12 9v12 M12 9C9 9 8 4 10.5 4 13 4 12 9 12 9z M12 9c3 0 4-5 1.5-5C11 4 12 9 12 9z",
  eyeoff: "M3 3l18 18 M10.6 6.1A9 9 0 0 1 12 6c5 0 9 6 9 6a15 15 0 0 1-3.2 3.6 M6.5 7.6A15 15 0 0 0 3 12s4 6 9 6a8 8 0 0 0 3.2-.7 M9.9 9.9a3 3 0 0 0 4.2 4.2",
  up: "m6 15 6-6 6 6",
  bell: "M6 17v-6a6 6 0 0 1 12 0v6l2 2H4z M10 21h4",
  backup: "M12 4v11 M7 10l5 5 5-5 M4 20h16",
  palette: "M12 3a9 9 0 1 0 0 18c1.6 0 2.2-1 1.6-2.1-.6-1.1 0-2.1 1.4-2.1H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z M7.5 11.5h.01 M10 7.5h.01 M14.5 7.5h.01",
  chat: "M4 5h16v11H9l-5 4z M8 9h8 M8 12h5",
  steps: "M8 3.5c1.6 0 2.6 1.7 2.3 3.7S8.9 11 7.6 11 5.1 9.2 5.4 7.2 6.4 3.5 8 3.5z M6.4 13.2h3.4v1.4a1.7 1.7 0 0 1-3.4 0z M16.4 9c1.6 0 2.6 1.7 2.3 3.7s-1.4 3.8-2.7 3.8-2.5-1.8-2.2-3.8 1-3.7 2.6-3.7z M14.8 18.4h3.4v1.4a1.7 1.7 0 0 1-3.4 0z",
  mail: "M3 6h18v12H3z M3.5 7l8.5 6.5L20.5 7",
  down: "m6 9 6 6 6-6",
  exit: "M9 4H4v16h5 M10 12h11 M16 7l5 5-5 5",
  shiny:
    "m9 4 2 5 5 2-5 2-2 5-2-5-5-2 5-2z M18 14l1.3 3.2L22 18.5l-2.7 1.3L18 23l-1.3-3.2L14 18.5l2.7-1.3z M19 1.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z",
  spark: "m12 3 2 6 7 3-7 2-2 7-2-7-7-2 7-3z",
  chevron: "m9 5 7 7-7 7",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5 M12 7.5h.01",
  crown: "M3 7l5 4 4-7 4 7 5-4-2 10H5z M5 20h14",
  star: "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  shield: "m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z",
  ball: "M3 12h18 M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
};
// The shiny marker: three four-point sparkles, a large one, a medium one and a small one.
import { SPARKLE } from "./shiny-glyph";
// Two interlocking links: marks a running chain (the shiny sparkle stays for shiny Pokémon themselves).
export function ChainMark({ size = "0.95em", title = "Chain" }) {
  return (
    <svg className="chain-mark" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={title} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 14a4.2 4.2 0 0 0 5.9 0l3-3a4.2 4.2 0 0 0-5.9-5.9l-1.1 1.1" />
      <path d="M14 10a4.2 4.2 0 0 0-5.9 0l-3 3a4.2 4.2 0 0 0 5.9 5.9l1.1-1.1" />
    </svg>
  );
}
export function ShinyMark({ size = "0.95em", title = "Shiny" }) {
  return (
    <svg className="shiny-mark" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={title}>
      <g transform="translate(0 6) scale(0.66)">
        <path d={SPARKLE} fill="currentColor" />
      </g>
      <g transform="translate(14 0) scale(0.42)">
        <path d={SPARKLE} fill="currentColor" />
      </g>
      <g transform="translate(16.5 15.5) scale(0.3)">
        <path d={SPARKLE} fill="currentColor" />
      </g>
    </svg>
  );
}
function ItemGlyph({ item, size, ...props }) {
  const style = useSpriteStyle();
  return <img className="emerald-item-icon" src={visualItemUrl(item, "items", style)} width={size} height={size} alt="" aria-hidden="true" {...props} />;
}
export function Icon({ name, size = 20, ...props }) {
  const item = { ticket: "eon_ticket", ball: "poke_ball", spark: "rare_candy" }[
    name
  ];
  if (item) return <ItemGlyph item={item} size={size} {...props} />;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-info-glyph={name === "info" ? "" : undefined}
      {...props}
    >
      <path d={iconPaths[name] || iconPaths.spark} />
    </svg>
  );
}

export function TrainerPortrait({ overworld = false, avatar }) {
  const current = useAvatar();
  const id = avatar || current;
  // Red and Leaf are full-body pictures: frame the head and shoulders.
  if (!overworld && id !== "brendan")
    return (
      <svg className="trainer-portrait" viewBox="14 3 36 40" aria-hidden="true">
        <image href={avatarPortrait(id)} width={64} height={64} />
      </svg>
    );
  return (
    <svg
      className={overworld ? "trainer-overworld" : "trainer-portrait"}
      viewBox={overworld ? "0 0 16 32" : "16 0 40 44"}
      aria-hidden="true"
    >
      <image
        href={`${import.meta.env.BASE_URL}emerald/${overworld ? "brendan-overworld" : "brendan-portrait"}.png`}
        width={overworld ? 32 : 64}
        height={overworld ? 32 : 64}
      />
    </svg>
  );
}

// A Kanto trainer's front picture (64x64 pixel art from FireRed/LeafGreen).
export function TrainerPic({ pic, size = 56, className = "" }) {
  if (!pic) return null;
  return (
    <img
      className={`trainer-pic ${className}`}
      src={`${import.meta.env.BASE_URL}emerald/trainers/${pic}.png`}
      width={size}
      height={size}
      alt=""
    />
  );
}

// A Kanto Gym badge (16x16 pixel art); a dark silhouette until it is earned.
export function BadgeIcon({ id, earned = true, size = 28, className = "" }) {
  return (
    <img
      className={`badge-icon ${className}`}
      src={`${import.meta.env.BASE_URL}emerald/badges/${id}${earned ? "" : "-locked"}.png`}
      width={size}
      height={size}
      alt=""
    />
  );
}
