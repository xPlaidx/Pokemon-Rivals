import { trainerLevel, APPROACH_LEVELS, approachBlock } from "./trainer-progress.js";
import { speciesData, catalog } from "./game-data.js";
import { METHOD_NAMES } from "./expeditions.js";
import { PROJECTS, projectReady } from "./items.js";
import { ownedMoves } from "./pokemon-growth.js";
export function progressSnapshot(p) {
  return {
    level: trainerLevel(p),
    methods: Object.keys(APPROACH_LEVELS).filter(m => !approachBlock(p, m)),
    projects: PROJECTS.filter((g) => projectReady(p, g.id)).map((g) => g.id),
    pokemon: (p.party || []).map((c) => ({
      id: c.id,
      species: c.species,
      level: c.level,
      shiny: !!c.shiny,
      // What the Pokémon actually knows, and moves waiting for the player to
      // decide on, so a notice can say "learned" rather than "available".
      moves: ownedMoves(c),
      pending: c.pendingMoves || [],
    })),
  };
}
export function levelNotices(before, after) {
  if (!before) return [];
  const notices = [];
  if (after.level > before.level) {
    const unlocks = Object.entries(APPROACH_LEVELS)
      .filter(
        ([method, lv]) =>
          method !== "land" && lv > before.level && lv <= after.level && (!after.methods || after.methods.includes(method)),
      )
      .map(([method]) => `${METHOD_NAMES[method]} expeditions`);
    for (const g of PROJECTS)
      if (after.projects.includes(g.id) && !before.projects.includes(g.id))
        unlocks.push(g.name);
    notices.push({ title: `Trainer reached Lv. ${after.level}`, unlocks });
  }
  for (const c of after.pokemon) {
    const old = before.pokemon.find((x) => x.id === c.id);
    if (!old || c.level <= old.level) continue;
    const data = speciesData(c.species),
      previousMoves = new Set(
        (speciesData(old.species)?.levelUp || [])
          .filter((m) => m.level <= old.level)
          .map((m) => m.move),
      );
    const moves = [
      ...new Set(
        (data?.levelUp || [])
          .filter(
            (m) =>
              (c.species !== old.species || m.level > old.level) &&
              m.level <= c.level &&
              !previousMoves.has(m.move),
          )
          .map((m) => m.move),
      ),
    ]
      .map((id) => {
        const name = catalog.moves[id]?.name;
        if (!name) return null;
        // Older snapshots carry no move lists: keep the plain wording.
        if (!c.moves) return `${name} is available in the level-up learnset`;
        if (c.moves.includes(id)) return `${c.species} learned ${name}!`;
        if (c.pending?.includes(id))
          return `${c.species} wants to learn ${name}`;
        return null;
      })
      .filter(Boolean);
    const unlocks = [
      ...(old.species !== c.species
        ? [`Evolved from ${old.species} into ${c.species}`]
        : []),
      ...moves,
    ];
    notices.push({
      title: `${c.species} reached Lv. ${c.level}`,
      unlocks,
      species: c.species,
      shiny: c.shiny,
    });
  }
  return notices;
}
