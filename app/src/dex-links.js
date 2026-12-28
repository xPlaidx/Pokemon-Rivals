// The reference pages for a species, and how they open: in Safari's in-app browser on iPhone (shared/native bridge
// "rivalsBrowser"), in a new tab in a web browser. Serebii's pages are its Ruby/Sapphire (Gen 3)
// Pokédex, and its Diamond/Pearl one for the species Gen 4 added.
import { speciesData } from "../shared/game-data.js";
import { formSpecies, splitForm } from "../shared/forms.js";

const speciesSlug = (name) => name.toLowerCase().replace(/♀/g, "-f").replace(/♂/g, "-m").replace(/[’'.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Cosmetic forms share a page; Gen IV forms with their own strategies don't.
const SMOGON_FORMS = new Set(["Rotom", "Wormadam", "Giratina", "Shaymin"]);
export function smogonDexLink(name, form) {
  const split = splitForm(name);
  const data = speciesData(split.species);
  if (!data) return null;
  const target = SMOGON_FORMS.has(data.name) ? formSpecies(data.name, form ?? split.form) : data.name;
  return `https://www.smogon.com/dex/dp/pokemon/${speciesSlug(target)}/`;
}

export function dexLinks(species) {
  const data = speciesData(species);
  if (!data) return [];
  const slug = speciesSlug(data.name);
  return [
    { id: "pokemondb", label: "PokémonDB", url: `https://pokemondb.net/pokedex/${slug}` },
    { id: "serebii", label: "Serebii", url: `https://www.serebii.net/pokedex-${data.number > 386 ? "dp" : "rs"}/${String(data.number).padStart(3, "0")}.shtml` },
  ];
}
export function openDexLink(url, host = globalThis.window) {
  const bridge = host?.webkit?.messageHandlers?.rivalsBrowser;
  if (bridge) bridge.postMessage(url);
  else host?.open(url, "_blank", "noopener,noreferrer");
}
