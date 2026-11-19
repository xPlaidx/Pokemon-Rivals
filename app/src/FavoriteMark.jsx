import React from "react";
import { Icon } from "./art";
export default function FavoriteMark() {
  return <span className="pokemon-favorite-mark" role="img" aria-label="Favorite Pokémon" title="Favorite Pokémon"><Icon name="star" size={14} /></span>;
}
