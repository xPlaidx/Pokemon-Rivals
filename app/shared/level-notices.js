import { gymLeadersOf, gymTrainersAt, trainerStatus, rivalStepsOf, displayName, leagueDone, LEAGUE_TRAINER_LEVEL } from "./trainers.js";
import { openRegionsOf } from "./region-content.js";
import { MART, martLock } from "./mart.js";
import { ITEMS } from "./items.js";
import { trainerLevel, APPROACH_LEVELS, approachBlock } from "./trainer-progress.js";
import { METHOD_NAMES } from "./expeditions.js";
import { PROJECTS, projectReady, projectAvailable } from "./items.js";
import { ownedMoves } from "./pokemon-growth.js";
function levelChallenges(p) {
  const rows = [];
  for (const region of openRegionsOf(p)) {
    for (const gym of gymLeadersOf(region)) {
      const first = gymTrainersAt(gym.id)[0] || gym;
      if (!(p.badges || []).includes(gym.badge) && trainerStatus(p, first.id).state === "ready")
        rows.push({id:gym.id, name:`${gym.name} Gym challenge`, level:gym.minTrainerLevel});
    }
    for (const stage of rivalStepsOf(region)) if (stage.minTrainerLevel && trainerStatus(p, stage.id).state === "ready")
      rows.push({id:stage.id,name:`${displayName(stage,p)} · ${region}`,level:stage.minTrainerLevel});
    // The Elite Four and Champion open at a Trainer level, so announce them when it is reached (badges are a separate gate).
    if (!leagueDone(p, region)) rows.push({id:`league:${region}`,name:`${region[0].toUpperCase()+region.slice(1)} Elite Four and Champion`,level:LEAGUE_TRAINER_LEVEL});
  }
  return rows;
}
export function progressSnapshot(p) {
  return {
    level: trainerLevel(p),
    challenges: levelChallenges(p),
    methods: Object.keys(APPROACH_LEVELS).filter(m => !approachBlock(p, m)),
    stock: Object.keys(MART).filter(id => MART[id].level && !martLock(p, id)),
    research: PROJECTS.filter(g => projectAvailable(p, g)).map(g => g.id),
    projects: PROJECTS.filter((g) => projectReady(p, g.id)).map((g) => g.id),
    pokemon: (p.party || []).map((c) => ({
      id: c.id,
      species: c.species,
      ...(c.form !== undefined ? { form: c.form } : {}),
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
    for (const id of after.stock || [])
      if (before.stock ? !before.stock.includes(id) : MART[id]?.level > before.level)
        unlocks.push(`${ITEMS[id]?.name || id} · Pokémart`);
    for (const id of after.research || []) {
      const project = PROJECTS.find(g => g.id === id);
      if (project && !after.projects.includes(id) && (before.research ? !before.research.includes(id) : project.level > before.level))
        unlocks.push(`${project.name} · Oak’s Lab`);
    }
    for (const challenge of after.challenges || [])
      if (challenge.level > before.level && challenge.level <= after.level) unlocks.push(challenge.name);
    notices.push({ trainer: true, level: after.level, title: `Trainer reached Lv. ${after.level}`, unlocks: [...new Set(unlocks)] });
  }
  return notices;
}
