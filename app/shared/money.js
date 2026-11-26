// Pokédollars (₽): what the player spends in the Poké Mart. Battles, Oak's requests and the battle side of
// the Journal pay them; Research Points stay for Oak's Lab projects.
//
// Trainer prizes follow Emerald (pokeemerald battle_script_commands.c, GetTrainerMoneyToGive):
//   prize = 4 x the level of the trainer's last Pokémon x the trainer class's value
// with the values of gTrainerMoneyTable (src/battle_main.c). Kanto-only classes that Emerald does not have
// use FireRed's value for that class (pokefirered gTrainerMoneyTable), so every region shares one formula.
import { badgeCount } from "./trainer-progress.js";

export const MONEY_CAP = 999999; // the cartridge wallet limit
export const LOSS_SHARE = 0.1; // losing an active trainer, Gym or League battle
export const IDLE_LOSS_SHARE = 0.05; // an idle expedition losing its trainer fight

export const CLASS_VALUES = {
  // Emerald
  "Team Aqua": 5, "Aqua Admin": 10, "Aqua Leader": 20, "Aroma Lady": 10, "Ruin Maniac": 15, Interviewer: 12,
  "Tuber♀": 1, "Tuber♂": 1, "Sis and Bro": 3, Cooltrainer: 12, "Hex Maniac": 6, Lady: 50, Beauty: 20,
  "Rich Boy": 50, "Pokémaniac": 15, "Swimmer♂": 2, "Black Belt": 8, Guitarist: 8, Kindler: 8, Camper: 4,
  "Old Couple": 10, "Bug Maniac": 15, Psychic: 6, Gentleman: 20, "Elite Four": 25, "Gym Leader": 25,
  "School Kid": 5, "Sr. and Jr.": 4, "Pokéfan": 20, Expert: 10, Youngster: 4, Champion: 50, Fisherman: 10,
  Triathlete: 10, "Dragon Tamer": 12, "Bird Keeper": 8, "Ninja Boy": 3, "Battle Girl": 6, "Parasol Lady": 10,
  "Swimmer♀": 2, Picnicker: 4, "Ace Trainer": 12, Firebreather: 8, Scientist: 12, Policeman: 10, Teacher: 8, Sage: 8, Executive: 20, "Double Team": 12, Tuber: 1, Boss: 25, "Dragon Masters": 25, Elder: 8, "Kimono Girl": 15, "Mystery Man": 15, "Pokémon Trainer": 50, Twins: 3, Sailor: 8, Collector: 15, Rival: 15, "Pokémon Breeder": 10,
  "Pokémon Ranger": 12, "Team Magma": 5, "Magma Admin": 10, "Magma Leader": 20, Lass: 4, "Bug Catcher": 4,
  Hiker: 10, "Young Couple": 8, "Winstrate": 10,
  // Kanto-only classes (FireRed values)
  "Team Rocket": 8, Engineer: 12, Gamer: 18, "Super Nerd": 6, Channeler: 8, Biker: 5, "Cue Ball": 6,
  Burglar: 22, Juggler: 10, Tamer: 10,
  // Johto-only classes (hidden until Johto opens). Rivals follows one formula in every region, so each takes the
  // value of the closest class in Emerald or FireRed: HeartGold's Bird Keeper, Ace Trainers, Medium, and the four
  // Johto Elite Four members (Will, Koga, Bruno, Karen) like their Gen 3 counterparts. Boarder and Skier have
  // no Gen 3 twin and use the default.
  "Bird Keeper Gs": 8, "Ace Trainer M": 12, "Ace Trainer F": 12, Medium: 8,
  Will: 25, Koga: 25, Bruno: 25, Karen: 25, Boarder: 5, Skier: 5,
};
export const DEFAULT_CLASS_VALUE = 5; // Emerald's value for any class missing from the table

export const classValue = (name) => CLASS_VALUES[name] ?? DEFAULT_CLASS_VALUE;
// Emerald's prize for beating a trainer whose party is `party` (the last Pokémon's level counts).
export function trainerPrize(def, party = def?.party || []) {
  const last = party[party.length - 1];
  return 4 * (last?.level || 1) * classValue(def?.class);
}
// Wild wins pay a little (the cartridges paid nothing): the wild Pokémon's level x 2.
export const wildPrize = (level, p = null) => Math.max(1, Math.floor(level || 1)) * (badgeCount(p || {}) >= 8 ? 8 : badgeCount(p || {}) >= 6 ? 6 : badgeCount(p || {}) >= 3 ? 4 : 2);
export const catchPrize = (level, p) => badgeCount(p || {}) >= 3 ? Math.floor(wildPrize(level, p) / 2) : 0;

export function addMoney(p, amount) {
  const n = Math.max(0, Math.floor(amount || 0));
  const before = p.money || 0;
  p.money = Math.min(MONEY_CAP, before + n);
  return p.money - before;
}
// Takes `share` of the player's money (rounded down, never below zero) and returns what was paid.
export function loseMoney(p, share) {
  const paid = Math.floor((p.money || 0) * share);
  p.money = Math.max(0, (p.money || 0) - paid);
  return paid;
}
export function spendMoney(p, amount) {
  if ((p.money || 0) < amount) throw Error("You don't have enough money.");
  p.money -= amount;
}

// Quests and Oak's requests were tuned in Research Points; the battle-themed ones now pay Pokédollars at
// this rate, growing with badges so day-to-day income keeps up with Mart prices (x1 with no badges, x3 with 8).
export const MONEY_PER_POINT = 20;
export const moneyScale = (p) => 1 + badgeCount(p) / 4;
export const pointsToMoney = (p, points) => Math.round((points * MONEY_PER_POINT * moneyScale(p)) / 10) * 10;
// A reward paid in money instead of research: the research amount is kept as `xpBasis` so Trainer EXP
// (which follows the research a reward pays) stays the same. `both` keeps the research and adds money.
export function payInMoney(p, rewards, both = false) {
  if (!rewards?.research) return rewards;
  const r = { ...rewards, money: (rewards.money || 0) + pointsToMoney(p, rewards.research) };
  if (!both) {
    r.xpBasis = rewards.research;
    delete r.research;
  }
  return r;
}
export const formatMoney = (n) => `₽${Math.max(0, Math.floor(n || 0)).toLocaleString("en-US")}`;
