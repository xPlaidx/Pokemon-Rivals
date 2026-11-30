// Johto's trainers now carry HGSS's own movesets (moveIds in johto-trainers.json), so only Kanto's need fixes here. A fix
// replaces the cartridge set from pokefirered too, because those sets predate the move split.
// Hand-picked movesets for a few Gym, League and rival Pokémon whose cartridge moves (the last four they learn by their level)
// got much weaker when moves began to pick their own Physical or Special category (the Gen 4 move split): Spark and Ice Punch
// went physical on special attackers, Hyper Beam and Ancient Power went special on physical ones. Each is a move the species
// can really learn; everything else about these trainers is unchanged. Keys: trainer id, then species.
export const TRAINER_MOVE_FIXES = {
  "elite-lorelei": { Jynx: ["icebeam", "psychic", "meanlook", "faketears"] },
  "elite-lance": { Gyarados: ["hydropump", "dragondance", "earthquake", "bite"], Aerodactyl: ["rockslide", "scaryface", "takedown", "earthquake"] },
  champion: { Gyarados: ["hydropump", "dragondance", "earthquake", "bite"] },
  "fuchsia-gym": { Muk: ["sludgebomb", "minimize", "screech", "acidarmor"] },
  "celadon-gym": { Tangela: ["absorb", "growth", "poisonpowder", "megadrain"] },
  "vermilion-gym": { Voltorb: ["tackle", "screech", "sonicboom", "shockwave"] },
};
export const withMoveFixes = (def, party) =>
  TRAINER_MOVE_FIXES[def?.id] ? party.map((m) => (TRAINER_MOVE_FIXES[def.id][m.species] ? { ...m, moveIds: [...TRAINER_MOVE_FIXES[def.id][m.species]] } : m)) : party;
