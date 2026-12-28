import React, { useId } from "react";
import { speciesData } from "../shared/game-data.js";
// The custom family EV candy uses the Pokémon's Gen III type colors.
export const CANDY_TYPE_COLORS = {
  Normal: "#a8a878",
  Fire: "#f08030",
  Water: "#6890f0",
  Electric: "#f8d030",
  Grass: "#78c850",
  Ice: "#98d8d8",
  Fighting: "#c03028",
  Poison: "#a040a0",
  Ground: "#e0c068",
  Flying: "#a890f0",
  Psychic: "#f85888",
  Bug: "#a8b820",
  Rock: "#b8a038",
  Ghost: "#705898",
  Dragon: "#7038f8",
  Dark: "#705848",
  Steel: "#b8b8d0",
};
export default function FamilyCandy({ species, size = 24 }) {
  const clip = `family-candy-${useId().replace(/:/g, "")}`;
  const types = speciesData(species)?.types || ["Normal"];
  const colors = [types[0], types[1] || types[0]].map(
    (t) => CANDY_TYPE_COLORS[t],
  );
  const shape =
    "M8 2h8v1h3v2h2v3h1v8h-1v3h-2v2h-3v1H8v-1H5v-2H3v-3H2V8h1V5h2V3h3Z";
  return (
    <span
      className="family-candy-sprite"
      role="img"
      aria-label={`${types.join(" / ")} EV candy`}
      data-candy-types={types.join(",")}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clip}>
            <path d={shape} />
          </clipPath>
        </defs>
        <path d={shape} fill="#796a50" />
        <g clipPath={`url(#${clip})`}>
          <path
            d="M8 3h8v1h3v2h1v2h1v8h-1v2h-1v2h-3v1H8v-1H5v-2H4v-2H3V8h1V6h1V4h3Z"
            fill="#fff0c4"
          />
          <path d="M5 5h3V4h8v1h3v2H7v2H4V7h1Z" fill="#fff9e8" />
          <path d="M3 8h18v3H3Z" fill={colors[0]} data-candy-band={types[0]} />
          <path
            d="M3 14h18v3H3Z"
            fill={colors[1]}
            data-candy-band={types[1] || types[0]}
          />
          <path
            d="M19 6h2v12h-2v2h-3v1H8v-2h8v-1h2V8h1Z"
            fill="#665138"
            opacity=".22"
          />
          <path d="M5 8h2v3H5Zm0 6h2v3H5Z" fill="#fff" opacity=".25" />
        </g>
      </svg>
    </span>
  );
}
