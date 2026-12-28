import { availableBuildTraining, currentBuildTraining, rememberBuildTraits } from "./build-training.js";
import { speciesData } from "./game-data.js";
import { idleReserved } from "./items.js";
import { inDaycare } from "./daycare.js";

// Account owner chooses an already earned trait from the individual Pokémon.
// Does not consume a training item, alter saved builds, or grant new training.
export function selectActiveTrait(p, id, kind, value) {
  if (p.encounter || p.gymRun?.active || p.leagueRun?.active)
    throw Error("Finish your current encounter, Gym or League run first.");
  const c = p.party?.find(mon => mon.id === id);
  if (!c) throw Error("Choose one of your Pokémon.");
  if (idleReserved(p, id) || inDaycare(p,id)) throw Error("Bring this Pokémon home first.");
  const learned = availableBuildTraining(c);
  const valid = kind === "ability" ? learned.abilities : kind === "nature" ? learned.natures : null;
  if (!valid || !valid.includes(value)) throw Error("Choose an unlocked ability or nature for this Pokémon.");
  if (currentBuildTraining(c)[kind] === value) return c;
  rememberBuildTraits(c);
  if (kind === "ability") {
    c.ability = value;
    c.abilitySlot = speciesData(c.species,c.form).abilities.indexOf(value);
  } else {
    c.originalNature ??= currentBuildTraining(c).nature;
    c.nature = value;
  }
  rememberBuildTraits(c);
  return c;
}
