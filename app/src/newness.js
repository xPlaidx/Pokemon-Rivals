import { useState } from "react";
import { PROJECTS, projectAvailable, projectReady } from "../shared/items.js";
import { EXTRA_GOALS, CHAINS } from "../shared/research-quests.js";
// "New" markers for things that open as the player progresses: Oak's research
// projects and the Journal's level-gated objectives and chains. What the player
// has already looked at is remembered on this device.
const PROJECT_KEY = "rivals.projectsSeen";
const QUEST_KEY = "rivals.questsSeen";
const read = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
};
const write = (key, ids) => {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {}
};
// The three original projects were always there; they are not "new".
const ORIGINAL_PROJECTS = ["supplies", "ultra", "curios"];
export const availableProjectIds = (p) =>
  PROJECTS.filter((g) => projectAvailable(p, g) && !projectReady(p, g.id)).map(
    (g) => g.id,
  );
export function questKeys() {
  const keys = [];
  for (const period of ["daily", "weekly"])
    for (const g of EXTRA_GOALS[period])
      keys.push({ key: `${period}:${g.id}`, level: g.level });
  return keys;
}
export function useNewness(p, level) {
  const [tick, setTick] = useState(0);
  if (!p) return { projects: [], quests: [], markProjects() {}, markQuests() {} };
  const projectSeen = read(PROJECT_KEY) || ORIGINAL_PROJECTS;
  const questSeen = read(QUEST_KEY) || [];
  const projects = availableProjectIds(p).filter((id) => !projectSeen.includes(id));
  const open = [
    ...questKeys()
      .filter((k) => p.simulated || level >= k.level)
      .map((k) => k.key),
    ...CHAINS.map((c) => `chain:${c.id}`),
  ];
  const quests = open.filter((k) => !questSeen.includes(k));
  return {
    projects,
    quests,
    markProjects() {
      const all = [...new Set([...projectSeen, ...availableProjectIds(p)])];
      if (all.length !== projectSeen.length || !read(PROJECT_KEY)) {
        write(PROJECT_KEY, all);
        setTick(tick + 1);
      }
    },
    markQuests() {
      const all = [...new Set([...questSeen, ...open])];
      if (all.length !== questSeen.length) {
        write(QUEST_KEY, all);
        setTick(tick + 1);
      }
    },
  };
}
