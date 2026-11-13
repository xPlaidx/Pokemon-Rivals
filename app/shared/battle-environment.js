import { areaFor, METHOD_NAMES } from "./expeditions.js";
export const BATTLE_BIOME_LABELS = {
  water: "Water",
  building: "Indoors",
  cave: "Cave",
  sand: "Shore",
  rock: "Rocky terrain",
  "tall-grass": "Tall grass",
};
export function battleEnvironment(encounter) {
  const area = areaFor(encounter?.area),
    method = encounter?.method || area?.defaultMethod || "land";
  const id = area?.id || "",
    water = method === "surf" || method.endsWith("-rod");
  const indoor =
    /tower|mansion|plant|hideout|silph|gym|dojo|lab|museum|house|cottage|ss-anne|game-corner|department|underground/.test(
      id,
    );
  const biome = water
    ? "water"
    : indoor
      ? "building"
      : area?.art === "cave"
        ? "cave"
        : area?.art === "coast"
          ? "sand"
          : /route-(3|4|9|10|23)$/.test(id)
            ? "rock"
            : "tall-grass";
  return {
    background: biome,
    location: area?.name || "Wild encounter",
    method,
    methodName: METHOD_NAMES[method] || "Land / interior",
    label: BATTLE_BIOME_LABELS[biome],
  };
}
