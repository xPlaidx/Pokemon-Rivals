const fixedDamage = {
  sonicboom: "20 HP of damage",
  dragonrage: "40 HP of damage",
  seismictoss: "Damage equals the user's level",
  nightshade: "Damage equals the user's level",
};
const oneHitKO = new Set(["guillotine", "horndrill", "fissure", "sheercold"]);

// The cartridge table uses 1 as a damage-rule marker and 0 accuracy for
// moves that skip the accuracy check. Neither sentinel is a literal stat.
export function battleMoveStats(move) {
  const id = move.id;
  let power = "—";
  let powerDetail = "No base power";
  if (Object.hasOwn(fixedDamage, id)) {
    power = "Fixed";
    powerDetail = fixedDamage[id];
  } else if (oneHitKO.has(id)) {
    power = "KO";
    powerDetail = "One-hit knockout";
  } else if (move.power === 1) {
    power = "Varies";
    powerDetail = "Depends on the move’s effect";
  } else if (Number.isFinite(move.power) && move.power > 0) {
    power = String(move.power);
    powerDetail = power;
  }
  const accuracy = Number.isFinite(move.accuracy) && move.accuracy > 0
    ? `${move.accuracy}%`
    : "—";
  const accuracyDetail = move.accuracy === true || move.accuracy === 0
    ? "No accuracy roll"
    : accuracy;
  return { power, powerDetail, accuracy, accuracyDetail };
}
