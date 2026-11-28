import { areaUnlocked, unlockedMethods } from './trainer-progress.js';
import { tablesFor } from './expeditions.js';
import { speciesData } from './game-data.js';
import { trainerList } from './trainers.js';

// Simulated travel can bypass gates, but recommendations should still follow badge progress.
export function recommendLocations({ player, places, journey, currentLeg, favorites = [], explored, online = false, now = Date.now() }) {
  const progressionPlayer = player.simulated ? { ...player, simulated: false } : player;
  const chapters = new Map(journey.flatMap((chapter, index) => chapter.areas.map(area => [area.id, index])));
  const caught = new Set(player.pokedex?.caught || []);
  const options = places.filter(area => areaUnlocked(progressionPlayer, area)).map(area => {
    const methods = unlockedMethods(area, player, online);
    const species = new Set(methods.flatMap(method => tablesFor(area.id, method, undefined, player).flatMap(table => table.slots.map(slot => slot.species))));
    const missing = [...species].filter(name => !caught.has(speciesData(name)?.id)).length;
    const trainers = trainerList(player, area.id, now).filter(t => !t.wins && t.state === 'ready').length;
    const chapter = chapters.get(area.id) ?? 99;
    return { area, missing, trainers, chapter, fresh: !explored(area) };
  }).filter(row => row.missing || row.trainers || favorites.includes(row.area.id));
  const pin = row => favorites.indexOf(row.area.id);
  const priority = row => row.chapter === currentLeg ? 0 : row.chapter < currentLeg ? 1 : 2;
  options.sort((a, b) => {
    const pa = pin(a), pb = pin(b);
    if (pa >= 0 || pb >= 0) return pa < 0 ? 1 : pb < 0 ? -1 : pa - pb;
    return priority(a) - priority(b) || Math.abs(a.chapter - currentLeg) - Math.abs(b.chapter - currentLeg) ||
      Number(b.fresh) - Number(a.fresh) || (b.missing + 2 * b.trainers) - (a.missing + 2 * a.trainers) || a.area.order - b.area.order;
  });
  return options.slice(0, 8).map(({ area, missing, trainers, fresh }) => {
    const kind = favorites.includes(area.id) ? 'Pinned' : fresh ? 'New' : 'Todo';
    const label = kind === 'Pinned' ? 'Pinned' : missing ? `${missing} to catch` : `${trainers} trainer${trainers === 1 ? '' : 's'}`;
    return [area, label, kind];
  });
}
