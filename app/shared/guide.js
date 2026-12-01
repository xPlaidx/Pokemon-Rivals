import { ticketCapacity } from "./ticket-capacity.js";
// The Home "Up Next" card: a guide that shows what matters to THIS player right now.
//  - A brand-new trainer gets a Welcome card with a few first steps (no Gym leader yet).
//  - After that, suggestions are scored by how relevant they are to where the player is (a Gym when the
//    player is ready or close, tickets about to be wasted, new places, ...) and nudged by what the player
//    has been doing and what they tap or dismiss (`learn`, kept on the phone).
// Everything here is plain rules: it runs offline, instantly, and sends nothing anywhere.
import { nextGoal, REGION_NAMES } from "./next-goal.js";
import { kantoAreas } from "./expeditions.js";
import { trainerLevel, trainerThreshold } from "./trainer-progress.js";

const DAY = 86400000;
const baseName = (name) => String(name || "Trainer").split("#")[0];
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const firstArea = () => (kantoAreas.find((a) => a.id === "route-1") || kantoAreas[0])?.id;

export function firstSteps(p) {
  const caught = p.pokedex?.caught?.length || 0;
  return [
    {
      id: "explore",
      label: "Explore",
      title: "Explore a location",
      hint: "Pick a place and head out.",
      done: (p.trainer?.areas?.length || 0) >= 1,
      go: { page: "explore", area: firstArea(), region: "kanto" },
    },
    {
      id: "catch",
      label: "Catch a Pokémon",
      title: "Catch a wild Pokémon",
      hint: "Battle one, then throw a Poké Ball.",
      done: caught >= 2,
      go: { page: "explore" },
    },
    {
      id: "trainer",
      label: "Win a trainer battle",
      title: "Win a trainer battle",
      hint: "Trainers pay EXP and items.",
      done: (p.trainer?.sources?.trainers || 0) > 0,
      go: { page: "explore" },
    },
    {
      id: "idle",
      label: "Idle expedition",
      title: "Try an idle expedition",
      hint: "Send the team out for 4 hours (less on a bike).",
      done: !!(p.idleExpedition || p.idleSummary),
      go: { page: "explore" },
    },
  ];
}
// A new trainer stays in the Welcome card until the first three steps are done.
export const isNewcomer = (p) => !p.simulated && !(p.regionsOpen || []).some(r => r !== "kanto") && firstSteps(p).slice(0, 3).some((s) => !s.done);

// Only the selected party, never boxed Pokémon, determines whether the team is capped.
export function partyAtCap(p, cap) {
  const selected = new Set(p.teamIds || []);
  const team = (p.party || []).filter((c) => selected.has(c.id));
  return Number.isFinite(cap) && team.length > 0 && team.every((c) => c.level >= cap);
}

// Every suggestion that currently makes sense, each with a base relevance score (0-100).
export function guideCandidates(p, ctx = {}) {
  const out = [];
  const steps = firstSteps(p);
  if (isNewcomer(p)) {
    const next = steps.find((s) => !s.done);
    const doneCount = steps.filter((s) => s.done).length;
    const fresh = doneCount === 0;
    out.push({
      id: `welcome:${next.id}`,
      kind: "welcome",
      score: 100,
      eyebrow: "Getting started",
      title: fresh ? `Welcome, ${baseName(p.name)}!` : next.title,
      subtitle: fresh ? "Next: explore a location." : next.hint,
      species: p.party?.[0]?.species,
      progress: { value: doneCount, target: steps.length },
      chips: steps.map((s) => ({ label: s.label, met: s.done })),
      go: next.go,
    });
    return out;
  }

  const level = p.simulated ? 999 : trainerLevel(p);
  const caught = p.pokedex?.caught?.length || 0;
  const g = nextGoal(p);

  if (g.kind === "gym" && g.gym) {
    const { gym } = g;
    const needsLevel = level < gym.minTrainerLevel;
    const needsDex = !p.simulated && caught < gym.minDex;
    const needsTrainers = gym.left > 0;
    const unmet = [needsLevel, needsDex, needsTrainers].filter(Boolean).length;
    const capped = !!g.cap && partyAtCap(p, g.cap.cap);
    const base = { region: g.region, chips: g.needs, cap: g.cap, go: { page: "explore", area: g.area, region: g.region } };
    if (!unmet) {
      out.push({
        ...base,
        id: `gym:${gym.number}:ready`,
        kind: "gym",
        score: capped ? 94 : 90,
        eyebrow: `Up Next · ${REGION_NAMES[g.region] || g.region}`,
        title: `Challenge ${g.title}`,
        subtitle: capped ? `${g.subtitle}. Your team is at the level cap, so this is how it rises.` : `${g.subtitle}. You meet every requirement.`,
        pic: g.pic,
      });
    } else {
      // Only the next step toward the Gym is shown, not the whole list at once.
      const closeness = (3 - unmet) / 3;
      const bonus = capped ? 10 : 0;
      if (needsTrainers && !needsLevel && !needsDex)
        out.push({ ...base, id: `gym:${gym.number}:trainers`, kind: "gym", score: 74 + bonus, eyebrow: "Up Next", title: `Beat the ${String(gym.city).replace(/ Gym$/, "")} Gym trainers`, subtitle: `${plural(gym.left, "trainer")} to go before you can face ${g.title}.`, pic: g.pic });
      else if (needsLevel) {
        const lo = trainerThreshold(level),
          hi = trainerThreshold(level + 1),
          xp = p.trainer?.xp || 0;
        out.push({
          ...base,
          id: `gym:${gym.number}:level`,
          kind: "level",
          score: 38 + closeness * 30 + bonus,
          eyebrow: "Up Next",
          title: `Reach Trainer Lv. ${gym.minTrainerLevel}`,
          subtitle: `Catching, exploring and battling all earn Trainer EXP. Then you can take on ${g.title}.`,
          icon: "spark",
          progress: { value: Math.max(0, xp - lo), target: Math.max(1, hi - lo) },
        });
      } else if (needsDex)
        out.push({
          ...base,
          id: `gym:${gym.number}:dex`,
          kind: "dex",
          score: 42 + closeness * 30 + bonus,
          eyebrow: "Up Next",
          title: `Catch ${plural(gym.minDex - caught, "more Pokémon")}`,
          subtitle: `${caught} of ${gym.minDex} registered. ${g.title} wants ${gym.minDex}.`,
          icon: "ball",
          progress: { value: caught, target: gym.minDex },
        });
    }
  } else if (g.kind === "rival") {
    out.push({id:`rival:${g.region}:${g.area}`,region:g.region,kind:"rival",score:92,eyebrow:`Up Next · ${REGION_NAMES[g.region]}`,title:`Challenge ${g.title}`,subtitle:g.subtitle,pic:g.pic,chips:g.needs,cap:g.cap,go:{page:"explore",area:g.area,region:g.region}});
  } else if (g.kind === "league") {
    out.push({ id: "league", kind: "league", score: 86, eyebrow: `Up Next · ${REGION_NAMES[g.region] || "Kanto"}`, title: g.title, subtitle: g.subtitle, chips: g.needs, cap: g.cap, icon: "shield", go: { page: "explore", area: g.area, region: g.region } });
  } else if (g.kind === "dex") {
    out.push({ id: "dex", kind: "dex", score: 52, eyebrow: `Up Next · ${REGION_NAMES[g.region] || "Kanto"}`, title: g.title, subtitle: g.subtitle, progress: g.progress, icon: "ball", go: { page: "pokedex" } });
  }

  // Tickets stop refilling at the earned capacity, so a full set is wasted time.
  const idleBusy = !!p.idleExpedition || (p.idleSummary && !p.idleSummary.acknowledged);
  if ((p.tickets || 0) >= ticketCapacity(p) && !idleBusy)
    out.push({ id: "tickets-full", kind: "tickets", score: 68, eyebrow: "Suggested", title: "Your tickets are full", subtitle: `They stop refilling at ${ticketCapacity(p)}. Use one to explore, or send the team on an idle expedition.`, icon: "ticket", go: { page: "explore" } });
  if (ctx.newAreas > 0)
    out.push({ id: "new-areas", kind: "areas", score: 62, eyebrow: "Suggested", title: `${plural(ctx.newAreas, "new place")} to explore`, subtitle: (ctx.newAreaNames || []).slice(0, 2).join(", ") || "Unlocked by your progress.", icon: "explore", go: { page: "explore" } });
  if (!steps[3].done && (p.tickets || 0) >= 2)
    out.push({ id: "try-idle", kind: "idle", score: 48, eyebrow: "Suggested", title: steps[3].title, subtitle: steps[3].hint, icon: "ticket", go: { page: "explore" } });
  if (!out.length)
    out.push({ id: "keep-going", kind: "dex", score: 10, eyebrow: "Suggested", title: `Keep exploring ${REGION_NAMES[g.region] || "Kanto"}`, subtitle: "Catch new Pokémon and fill the Pokédex.", icon: "explore", go: { page: "explore" } });
  return out;
}

// How much of the player's progress comes from battling vs exploring/collecting (their play style).
function styleShares(p) {
  const s = p.trainer?.sources || {};
  const battle = (s.trainers || 0) + (s.pokemon || 0),
    explore = (s.exploration || 0) + (s.pokedex || 0);
  const total = battle + explore;
  return total < 200 ? null : { battle: battle / total, explore: explore / total };
}
const BATTLE_KINDS = new Set(["gym", "league", "level", "rival"]);
const EXPLORE_KINDS = new Set(["dex", "areas", "tickets", "idle"]);
// `learn` = { kinds: { [kind]: { shown, taps } }, snooze: { [id]: untilMs } }, kept per trainer on the phone.
function factor(c, learn, style) {
  if (c.kind === "welcome") return 1;
  let f = 1;
  const k = learn?.kinds?.[c.kind];
  if (k && k.shown >= 6 && !k.taps) f *= 0.6; // shown a lot, never tapped
  else if (k && k.taps >= 2) f *= 1.12;
  if (style) {
    if (BATTLE_KINDS.has(c.kind)) f *= 0.9 + 0.3 * style.battle;
    if (EXPLORE_KINDS.has(c.kind)) f *= 0.9 + 0.3 * style.explore;
  }
  return f;
}
export function pickGuide(p, ctx = {}, learn = {}) {
  if (!p) return null;
  const now = ctx.now ?? Date.now();
  const style = styleShares(p);
  const ranked = guideCandidates(p, ctx)
    .filter((c) => !(learn?.snooze?.[c.id] > now))
    .map((c) => ({ ...c, rank: c.score * factor(c, learn, style) }))
    .sort((a, b) => b.rank - a.rank);
  let top = ranked[0] || null;
  // Back after a few days away: greet them, then point at the same most relevant thing.
  if (top && top.kind !== "welcome" && (ctx.daysAway || 0) >= 2)
    top = { ...top, eyebrow: "Welcome back", subtitle: `${Math.round(ctx.daysAway)} days away. ${top.subtitle}` };
  return top;
}
export const SNOOZE_MS = DAY;
