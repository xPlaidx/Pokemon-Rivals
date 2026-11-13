// What each Nature does to a Pokémon's stats: +10% to one stat and -10% to another (or nothing for the
// five neutral Natures). The games show the raised stat in red and the lowered stat in blue.
const EFFECTS = {
  Lonely: ["atk", "def"], Brave: ["atk", "spe"], Adamant: ["atk", "spa"], Naughty: ["atk", "spd"],
  Bold: ["def", "atk"], Relaxed: ["def", "spe"], Impish: ["def", "spa"], Lax: ["def", "spd"],
  Timid: ["spe", "atk"], Hasty: ["spe", "def"], Jolly: ["spe", "spa"], Naive: ["spe", "spd"],
  Modest: ["spa", "atk"], Mild: ["spa", "def"], Quiet: ["spa", "spe"], Rash: ["spa", "spd"],
  Calm: ["spd", "atk"], Gentle: ["spd", "def"], Sassy: ["spd", "spe"], Careful: ["spd", "spa"],
};
export const NATURE_NAMES = [...Object.keys(EFFECTS), "Hardy", "Docile", "Serious", "Bashful", "Quirky"];
// { plus, minus } for a nature name; both are null for a neutral one.
export function natureEffect(name) {
  const [plus, minus] = EFFECTS[name] || [null, null];
  return { plus, minus };
}
// "up" (+10%, red), "down" (-10%, blue) or "" for one stat. HP is never changed by a Nature.
export function natureMark(name, stat) {
  const { plus, minus } = natureEffect(name);
  return stat === plus ? "up" : stat === minus ? "down" : "";
}
