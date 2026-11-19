import genders from "./data/genders.json" with { type: "json" };
import { speciesData } from "./game-data.js";
export function genderInfo(species) {
  return (
    genders.species[speciesData(species)?.id] || {
      gender: "N",
      female: 0,
      male: 0,
    }
  );
}
export function randomGender(species, randomInt) {
  const threshold = speciesData(species)?.genderThreshold ?? 255;
  if (threshold === 255) return "N";
  if (threshold === 254) return "F";
  if (threshold === 0) return "M";
  return randomInt(256) < threshold ? "F" : "M";
}
export const genderSymbol = (gender) =>
  gender === "F" ? "♀" : gender === "M" ? "♂" : "";
export function genderDescription(species) {
  const s = genderInfo(species);
  return s.gender === "N"
    ? "Genderless"
    : s.gender === "F"
      ? "Female"
      : s.gender === "M"
        ? "Male"
        : `${s.male * 100}% male · ${s.female * 100}% female`;
}
export function renamePokemon(p, id, name) {
  const c = p.party.find((c) => c.id === id);
  if (!c) throw Error("Choose a Pokémon you own.");
  if (typeof name !== "string") throw Error("Enter a nickname.");
  const value = name.trim().normalize("NFC");
  if ([...value].length > 12 || /[\p{Cc}\p{Cf}<>|]/u.test(value))
    throw Error("Use a nickname of up to 12 characters.");
  if (value) c.nickname = value;
  else delete c.nickname;
  return c;
}

export function favoritePokemon(p, id, favorite) {
  const c = p.party.find(c => c.id === id);
  if (!c) throw Error("Choose a Pokémon you own.");
  if (typeof favorite !== "boolean") throw Error("Choose a favorite setting.");
  if (favorite) c.favorite = true;
  else delete c.favorite;
  return c;
}
