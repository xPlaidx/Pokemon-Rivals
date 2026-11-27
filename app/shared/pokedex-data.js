import kanto from "./data/pokedex.json" with { type: "json" };
import enhancements from "./data/pokedex-enhancements.json" with { type: "json" };
import johto from "./data/pokedex-johto.json" with { type: "json" };
import hoenn from "./data/pokedex-hoenn.json" with { type: "json" };
import gen4 from "./data/pokedex-gen4.json" with { type: "json" };
export const pokedexData = {
  ...kanto,
  entries: { ...kanto.entries, ...enhancements.entries, ...johto.entries, ...hoenn.entries, ...gen4.entries },
};
