// Held-item effects the battle simulator does not handle (it covers Light Ball, Thick Club, Stick, Lucky Punch,
// Metal Powder and King's Rock): Emerald's Lucky Egg, Amulet Coin and Soothe Bell.
// Lucky Egg: the holder gains 50% more battle EXP (pokeemerald battle_script_commands.c).
export const luckyEggXp = (c, amount) => (c?.heldItem === "luckyegg" ? Math.floor((amount * 150) / 100) : amount);
// Amulet Coin: trainer prize money doubles when a Pokémon holding it is on the team that fought.
export function prizeMultiplier(p) {
  const team = (p.teamIds || []).map((id) => p.party.find((c) => c.id === id)).filter(Boolean);
  return team.some((c) => c.heldItem === "amuletcoin") ? 2 : 1;
}
// Soothe Bell: friendship gains grow by 50%, rounded down (pokeemerald AdjustFriendship).
export const soothedFriendship = (c, delta) => (delta > 0 && c?.heldItem === "soothebell" ? Math.floor((delta * 150) / 100) : delta);
