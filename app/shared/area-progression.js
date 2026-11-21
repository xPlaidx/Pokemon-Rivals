import data from "./data/area-progression.json" with { type: "json" };
export const AREA_PROGRESSION = data;
export const withAreaProgression = area => {
  const gate = data.regions[area.region || "kanto"]?.[area.id];
  return gate ? { ...area, badges: gate.badges, requiredBadges: gate.requiredBadges || [], requiresChampion: !!gate.requiresChampion } : area;
};
