/**
 * Johto's trainers in the same shape as Kanto's trainers.json (shared/data/johto-trainers.json): the eight Gyms with
 * their trainers, the Elite Four and Lance, and Silver's seven stages keyed by the starter YOU chose. Rosters and
 * levels are HeartGold/SoulSilver's (Johto plan decision 1); hand-picked HGSS movesets are kept as moveIds, and the
 * rest use the species' level-up learnset at its level, as Kanto's do.
 * Usage: node scripts/build-johto-trainers.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
const johto = JSON.parse(await readFile(new URL("../shared/data/johto.json", import.meta.url)));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// HGSS hand-picked movesets (when the source party carries them) become moveIds; other trainers use level-up moves.
const MOVE_ALIAS = { faintattack: "feintattack", hijumpkick: "highjumpkick", vicegrip: "visegrip", smellingsalt: "smellingsalts" };
const moveIds = (m) => { const ids = (m.moves || []).filter((x) => x !== "MOVE_NONE").map((x) => x.replace(/^MOVE_/, "").toLowerCase().replace(/[^a-z0-9]/g, "")).map((x) => MOVE_ALIAS[x] || x); return ids.length ? { moveIds: ids } : {}; };
const party = (list) => list.map((m) => ({ species: m.species, level: m.level, ...moveIds(m) }));
// Trainer pictures (public/emerald/trainers): from Heart & Soul (import-hns-trainer-pics.py); Silver, Skier and Boarder
// from Crystal (import-johto-trainer-pics.py); the classes Kanto already has reuse those pictures.
const LEADER_PIC = { Falkner: "leader_falkner", Bugsy: "leader_bugsy", Whitney: "leader_whitney", Morty: "leader_morty", Chuck: "leader_chuck", Jasmine: "leader_jasmine", Pryce: "leader_pryce", Clair: "leader_clair" };
const CLASS_PIC = { "Bird Keeper Gs": "bird_keeper", "Bug Catcher": "bug_catcher", Twins: "twins", Lass: "lass", Beauty: "beauty", Medium: "medium", "Black Belt": "black_belt", Boarder: "boarder", Skier: "skier", "Ace Trainer M": "cooltrainer_m", "Ace Trainer F": "cooltrainer_f" };
const ELITE_PIC = { Will: "elite_four_will", Koga: "elite_four_koga", Bruno: "elite_four_bruno", Karen: "elite_four_karen", Lance: "champion_lance" };
const gyms = johto.gyms.map((g) => ({ id: g.id, trainerIndex: g.trainerIndex, area: g.area, badge: g.badge, badgeName: g.badgeName, number: g.number, class: g.class, name: g.name, pic: LEADER_PIC[g.name] || null, party: party(g.party) }));
const gymTrainers = Object.fromEntries(
  Object.entries(johto.gymTrainers).map(([gym, list]) => [
    gym,
    list.map((t) => ({ id: slug(t.id || `${t.class}-${t.name}`), trainerIndex: t.trainerIndex, name: t.name, class: t.class, pic: CLASS_PIC[t.class] || null, party: party(t.party) })),
  ]),
);
// Silver picks the starter that beats yours: Chikorita beats Totodile, Cyndaquil beats Chikorita, Totodile beats Cyndaquil.
const COUNTER = { chikorita: "cyndaquil", cyndaquil: "totodile", totodile: "chikorita" }; // your starter -> Silver's
const byIndex = new Map(johto.rival.map((r) => [r.trainerIndex, r]));
// HGSS trainer indices for each of Silver's seven stages, with the starter family that index belongs to.
const STAGES = [
  { n: 1, picks: { cyndaquil: 2, totodile: 3, chikorita: 265 } },
  { n: 2, picks: { chikorita: 1, cyndaquil: 266, totodile: 269 } },
  { n: 3, picks: { chikorita: 263, cyndaquil: 267, totodile: 270 } },
  { n: 4, picks: { chikorita: 288, cyndaquil: 289, totodile: 271 } },
  { n: 5, picks: { chikorita: 264, cyndaquil: 268, totodile: 272 } },
  { n: 6, picks: { chikorita: 285, cyndaquil: 286, totodile: 287 } },
  { n: 7, picks: { chikorita: 489, cyndaquil: 490, totodile: 491 } },
];
const rival = [];
for (const stage of STAGES) {
  const parties = {}, trainerIndexes = {};
  // `picks` is keyed by Silver's starter; the app keys the party by the player's.
  for (const player of Object.keys(COUNTER)) {
    const index = stage.picks[COUNTER[player]];
    if (!byIndex.has(index)) throw Error(`Missing Silver party ${index}`);
    parties[player] = party(byIndex.get(index).party);
    trainerIndexes[player] = index;
  }
  rival.push({ id: `rival-johto-${stage.n}`, kind: "rival", area: null, stage: stage.n, class: "Rival", name: "Silver", pic: "rival_johto", trainerIndexes, parties });
}
const eliteFour = johto.eliteFour.map((e) => ({ id: `elite-${slug(e.name)}`, trainerIndex: e.trainerIndex, kind: "elite", area: null, class: e.class, name: e.name, pic: ELITE_PIC[e.name] || null, party: party(e.party) }));
const champion = { id: "champion-johto", trainerIndex: johto.champion.trainerIndex, kind: "champion", area: null, class: "Champion", name: johto.champion.name, pic: ELITE_PIC[johto.champion.name] || null, party: party(johto.champion.party) };
await writeFile(
  new URL("../shared/data/johto-trainers.json", import.meta.url),
  JSON.stringify({ notice: "Johto trainers in Kanto's trainers.json shape. HGSS rosters and levels; moves come from Gen 3 learnsets at runtime. Areas for the rival, Elite Four and Champion are set when Johto opens.", gyms, gymTrainers, rival, league: [...eliteFour, champion] }, null, 2) + "\n",
);
console.log(`${gyms.length} Gyms, ${Object.values(gymTrainers).flat().length} Gym trainers, ${rival.length} Silver stages, ${eliteFour.length} Elite Four + Champion`);
