// Regenerates QUESTS-RESEARCH-ITEMS.md (project root) from the game data so the
// review document never drifts from the code: `node scripts/export-quest-doc.mjs`.
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PROJECTS, EXCHANGES, ITEMS } from "../shared/items.js";
import { MILESTONES } from "../shared/milestones.js";
import {
  CHAINS,
  EXTRA_GOALS,
  LEGENDARIES,
  questGoals,
  legendaryGoals,
} from "../shared/research-quests.js";
import { speciesData } from "../shared/game-data.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { movesFor } from "../shared/battle.js";
import { catalog } from "../shared/game-data.js";

const rw = (r = {}) =>
  [
    r.balls && `${r.balls} Poké Balls`,
    r.great && `${r.great} Great Balls`,
    r.research && `${r.research} research`,
    r.xp && `${r.xp} party EXP`,
    r.tickets && `${r.tickets} ticket${r.tickets > 1 ? "s" : ""}`,
    ...Object.entries(r.items || {}).map(([id]) => ITEMS[id]?.name || id),
  ]
    .filter(Boolean)
    .join(", ");
const name = (id) => ITEMS[id]?.name || { ticket: "Expedition Ticket", basic: "Poké Ball", great: "Great Ball", ultra: "Ultra Ball" }[id] || id;
const projectName = (id) => PROJECTS.find((p) => p.id === id)?.name || id;
const out = [];
const h = (s) => out.push("", s, "");
const table = (head, rows) => {
  out.push(`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`);
  for (const r of rows) out.push(`| ${r.join(" | ")} |`);
};

out.push(
  "# Pokémon Rivals — Research, quests and items (review sheet)",
  "",
  "Generated from the game code by `development/outputs/pokemon-rivals/scripts/export-quest-doc.mjs` (run it again after changing quests, projects or items). Designs that are not built yet (the big daily/weekly pool, Oak requests, more chain types) live in `ROADMAP.md` under Roadmap > Quest progression, Level-gated quests, Oak requests and Daily & weekly quest pool.",
  "",
  "How the pieces fit: **research points** come from catches, battles and quests; Professor Oak's **projects** are funded with research points and unlock **Supply Exchange** items; the **Journal** holds daily and weekly objectives, chains and legendary investigations; **milestones** and Trainer level/badges decide when new projects and quests open.",
);

h("## 1. Oak's research projects");
out.push(
  "Open when every gate is met (earlier project, Trainer level, Gym badges, milestone). Complete when fully funded and the Pokédex target is reached. Funded by donating 50/100/250 research points.",
  "",
);
table(
  ["Project", "Cost (pts)", "Trainer Lv.", "Dex", "Badges", "After", "Milestone", "Unlocks"],
  PROJECTS.map((g) => [
    `**${g.name}**`,
    g.cost.toLocaleString(),
    g.level,
    g.dex,
    g.badges || "–",
    g.requires ? projectName(g.requires) : "–",
    g.milestone ? MILESTONES.find((m) => m.id === g.milestone).title : "–",
    g.text,
  ]),
);

h("## 2. Supply Exchange");
out.push("Items cost research points. Limits are per UTC day or week; some limits are raised by a project.", "");
table(
  ["Item", "Cost (pts)", "Needs project", "Limit", "Raised by", "Effect"],
  Object.entries(EXCHANGES).map(([id, e]) => [
    name(id),
    e.cost,
    e.project ? projectName(e.project) : "–",
    e.limit ? `${e.limit}/${e.period}` : "–",
    e.boost
      ? Object.entries(e.boost)
          .map(([p, n]) => `${projectName(p)} → ${n}/${e.period}`)
          .join(", ")
      : "–",
    ITEMS[id]?.text || (id === "ticket" ? "Idle expeditions and rematches (max 10 held)." : id === "basic" ? "Catch ball." : id === "great" ? "Better catch ball." : id === "ultra" ? "Best catch ball." : ""),
  ]),
);

h("## 3. Milestones");
out.push("Read from the save (so veterans already have theirs). Reaching one shows a popup; some gate projects.", "");
table(
  ["Milestone", "How", "Gates"],
  MILESTONES.map((m) => [
    `**${m.title}**`,
    m.text,
    PROJECTS.filter((g) => g.milestone === m.id).map((g) => g.name).join(", ") || "–",
  ]),
);

h("## 4. Daily and weekly objectives");
out.push("Resets at 00:00 UTC (weekly: Monday). Base goals are always present; extras open at a Trainer level and their targets grow with it.", "");
const base = (period) => {
  const p = { trainer: { xp: 0 }, quests: null, party: [], badges: [] };
  return questGoals(p, period, Date.parse("2026-11-02T12:00:00Z"));
};
for (const period of ["daily", "weekly"]) {
  out.push(`### ${period[0].toUpperCase() + period.slice(1)}`, "");
  const rows = base(period).map((g) => [g.title, g.text, "–", rw(g.rewards)]);
  for (const g of EXTRA_GOALS[period]) {
    const lo = g.make({ areas: [], types: [], defeats: 0, catches: 0, advancedWins: 0 }, g.level);
    const hi = g.make({ areas: [], types: [], defeats: 0, catches: 0, advancedWins: 0 }, 100);
    rows.push([
      `${lo.title}`,
      lo.text === hi.text ? lo.text : `${lo.text} (grows to: ${hi.text})`,
      `Lv. ${g.level}`,
      rw(lo.rewards),
    ]);
  }
  table(["Objective", "What", "Opens", "Rewards"], rows);
  out.push("");
}
out.push("Each claim also gives Trainer EXP (daily 50, weekly 250).");

h("## 5. Quest chains");
out.push("A Journal tab. Each step opens when the last is claimed; progress is the lifetime total. Every claim also gives 100 Trainer EXP.", "");
for (const c of CHAINS) {
  out.push(`### ${c.title} — ${c.blurb}`, "");
  table(
    ["Step", "Goal", "Rewards"],
    c.steps.map((s, i) => [i + 1, s.text, rw(s.rewards)]),
  );
  out.push("");
}

h("## 6. Legendary investigations");
out.push(
  "Flow: discover → investigation → permit research → one permit → one encounter (1 ticket). Only one of each legendary can ever be caught; a failed attempt can retry 24 hours later. Wild encounters use the cartridge level, Gen 3 base stats, abilities and catch rates; IVs, nature and shininess are random as on the cartridge.",
  "",
);
table(
  ["Legendary", "Where", "Lv.", "Types", "Discovered by"],
  LEGENDARIES.map((l) => [
    `**${l.species}** — ${l.title}`,
    l.location,
    l.level,
    speciesData(l.species).types.join("/"),
    l.id === "mew" ? "Exploring 5 locations" : `A wild win or catch at ${l.location}`,
  ]),
);
out.push("");
const blank = {
  quests: { totals: { areas: [], types: [], catches: 0, advancedWins: 0 }, caughtLegends: [], legends: {} },
  pokedex: { caught: [] },
  party: [],
};
for (const l of LEGENDARIES) {
  const p = JSON.parse(JSON.stringify(blank));
  const goals = (() => {
    try {
      return legendaryGoals(p, l.id, Date.parse("2026-11-02T12:00:00Z"));
    } catch {
      return [];
    }
  })();
  out.push(`**${l.species}** investigation goals:`, "");
  for (const g of goals) out.push(`- ${g.text} (target ${g.target})`);
  out.push("- Then permit research: 2 successful expeditions at the location, 5 field observations, 1 active clear.", "");
}

h("## 7. Legendary encounter stats (Gen 3)");
out.push("Level-up moves shown are the last four learned by that level, which is how the game fills a wild Pokémon's moves. Stat columns are at the encounter level with 15 IVs, 0 EVs and a neutral nature (the average of the random cartridge values).", "");
const stat = (base, level, hp) =>
  hp
    ? Math.floor(((2 * base + 15) * level) / 100) + level + 10
    : Math.floor(((2 * base + 15) * level) / 100) + 5;
table(
  ["Legendary", "Lv.", "Ability", "Catch rate", "HP", "Atk", "Def", "SpA", "SpD", "Spe", "Moves"],
  LEGENDARIES.map((l) => {
    const d = speciesData(l.species);
    const b = d.baseStats;
    return [
      l.species,
      l.level,
      d.abilities.join("/"),
      d.catchRate,
      stat(b.hp, l.level, true),
      stat(b.atk, l.level),
      stat(b.def, l.level),
      stat(b.spa, l.level),
      stat(b.spd, l.level),
      stat(b.spe, l.level),
      movesFor(l.species, l.level)
        .map((m) => catalog.moves[m]?.name || m)
        .join(", "),
    ];
  }),
);

h("## 8. Trainer levels (for reference)");
out.push("Trainer EXP thresholds: level N needs `50·(N−1)² + 250·(N−1)` EXP.", "");
table(
  ["Trainer Lv.", "EXP needed"],
  [5, 10, 15, 20, 30, 40, 50, 75, 100].map((n) => [n, trainerThreshold(n).toLocaleString()]),
);

await writeFile(
  fileURLToPath(new URL("../../../../QUESTS-RESEARCH-ITEMS.md", import.meta.url)),
  out.join("\n") + "\n",
);
console.log("Wrote QUESTS-RESEARCH-ITEMS.md");
