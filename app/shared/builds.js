import { validateBuildTraining, applyBuildTraining } from "./build-training.js";
// Competitive builds: a saved held item and moves for one of your Pokémon, used only in the Battle Frontier and friend battles.
// A build never changes the Pokémon itself. When a battle starts, `applyBuild` makes a copy of the Pokémon with the build's item and
// moves on it; nothing is written back, and those battles never use up a berry. Builds group into Teams (up to 6 slots, each a build
// or "this Pokémon as it is now"). Shared by the server and the Local engine.
import { ITEMS } from "./items.js";
import { itemUsable } from "./region-content.js";
import { ownedMoves } from "./pokemon-growth.js";
import { unlockedTMMoves } from "./mart.js";
import { catalog } from "./game-data.js";

export const BUILD_MOVES = 4;
export const BUILD_TEAM_SLOTS = 6;
export const INITIAL_BUILD_CAPACITY = 60;
export const BUILD_CAPACITY_INCREMENT = 10;
export const BUILD_CAPACITY_RESERVE = 10;

// Like collection boxes, every account has its own capacity, grows before
// running out of room, and never loses capacity when a preset is deleted.
export function buildCapacity(p) {
  const count = Array.isArray(p?.builds) ? p.builds.length : 0;
  const prior = p?.buildCapacity;
  const saved = Number.isSafeInteger(prior) && prior >= INITIAL_BUILD_CAPACITY &&
    prior % BUILD_CAPACITY_INCREMENT === 0 ? prior : INITIAL_BUILD_CAPACITY;
  const needed = Math.ceil((count + BUILD_CAPACITY_RESERVE + 1) / BUILD_CAPACITY_INCREMENT) * BUILD_CAPACITY_INCREMENT;
  return Math.max(saved, INITIAL_BUILD_CAPACITY, needed);
}

export function ensureBuildCapacity(p) {
  const capacity = buildCapacity(p);
  if (p.buildCapacity === capacity) return false;
  p.buildCapacity = capacity;
  return true;
}
export const MAX_BUILD_TEAMS = 20;
const NAME_MAX = 20;

export function ensureBuilds(p) {
  p.builds ??= [];
  p.buildTeams ??= [];
  ensureBuildCapacity(p);
  return p;
}
const clean = (s, fallback) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, NAME_MAX) || fallback;
const newId = (prefix) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// Builds can use equipped moves, previously learned moves, and compatible account TM unlocks.
export function buildMovePool(c, player) {
  const unlocked = player ? unlockedTMMoves(player, c).map(({ id }) => id) : [];
  return [...new Set([...ownedMoves(c), ...(c.learnedMoveIds || []), ...unlocked])].filter((id) => catalog.moves[id]);
}
// How many of an item you own in total: in the bag and on Pokémon. A build only needs you to own it once.
export function itemsOwned(p, item) {
  return (p.items?.[item] || 0) + (p.party || []).filter((c) => c.heldItem === item).length;
}
export const buildItemOk = (p, item) => !!item && ITEMS[item]?.kind === "held" && !ITEMS[item].valuable && itemUsable(p, item) && itemsOwned(p, item) > 0;

// Checks and normalizes the fields of a build; throws a message the player can read.
function checked(p, data, c) {
  const item = data.item || null;
  if (item && !buildItemOk(p, item)) throw Error("Choose a held item you own.");
  const pool = new Set(buildMovePool(c, p));
  if (!Array.isArray(data.moves)) throw Error("Choose moves for this build or leave the slots blank.");
  const moves = [...new Set(data.moves.map(String))];
  if (moves.length > BUILD_MOVES) throw Error(`A build has at most ${BUILD_MOVES} moves.`);
  if (!moves.every((m) => pool.has(m))) throw Error("Choose moves currently available to this Pokémon.");
  return { item, moves };
}
export function saveBuild(p, data) {
  ensureBuilds(p);
  const c = p.party.find((x) => x.id === data?.pokemonId);
  if (!c) throw Error("Choose a Pokémon from your collection.");
  const fields = checked(p, data, c);
  if (Object.hasOwn(data,"training")) fields.training = data.training === null ? null : validateBuildTraining(c,data.training);
  const old = data.id ? p.builds.find((b) => b.id === data.id) : null;
  if (data.id && !old) throw Error("That build no longer exists.");
  if (old && old.pokemonId !== c.id) throw Error("A build stays with its Pokémon.");
  if (old && !fields.moves.length) {
    const runs = [p.tower?.run,p.tower?.hall?.run,p.tower?.castle?.run,p.tower?.arcade?.run,p.tournament?.run];
    if (runs.some(run => (run?.team || []).some(slot => {
      const chosen = slot.build;
      return (typeof chosen === "object" ? chosen?.buildId : chosen) === old.id;
    }))) throw Error("Finish the current run before clearing this build’s last move.");
  }
  if (old) Object.assign(old, fields, { name: clean(data.name, old.name) });
  else p.builds.push({ id: newId("b"), pokemonId: c.id, name: clean(data.name, "Build"), ...fields });
  ensureBuildCapacity(p);
  return old || p.builds.at(-1);
}
export function deleteBuild(p, id) {
  ensureBuilds(p);
  if (!p.builds.some((b) => b.id === id)) throw Error("That build no longer exists.");
  p.builds = p.builds.filter((b) => b.id !== id);
  for (const t of p.buildTeams) for (const s of t.slots) if (s.buildId === id) s.buildId = null;
}
export function saveBuildTeam(p, data) {
  ensureBuilds(p);
  const slots = (Array.isArray(data?.slots) ? data.slots : []).map((s) => ({ pokemonId: String(s?.pokemonId), buildId: s?.buildId ? String(s.buildId) : null }));
  if (!slots.length || slots.length > BUILD_TEAM_SLOTS) throw Error(`A team has 1 to ${BUILD_TEAM_SLOTS} Pokémon.`);
  if (new Set(slots.map((s) => s.pokemonId)).size !== slots.length) throw Error("Each Pokémon can be in a team once.");
  for (const s of slots) {
    if (!p.party.some((c) => c.id === s.pokemonId)) throw Error("Choose Pokémon from your collection.");
    if (s.buildId && !p.builds.some((b) => b.id === s.buildId && b.pokemonId === s.pokemonId)) throw Error("A build does not belong to that Pokémon.");
  }
  const old = data.id ? p.buildTeams.find((t) => t.id === data.id) : null;
  if (data.id && !old) throw Error("That team no longer exists.");
  if (!old && p.buildTeams.length >= MAX_BUILD_TEAMS) throw Error(`You can keep ${MAX_BUILD_TEAMS} teams.`);
  if (old) Object.assign(old, { slots, name: clean(data.name, old.name) });
  else p.buildTeams.push({ id: newId("t"), name: clean(data.name, "Team"), slots });
  return old || p.buildTeams.at(-1);
}
export function deleteBuildTeam(p, id) {
  ensureBuilds(p);
  if (!p.buildTeams.some((t) => t.id === id)) throw Error("That team no longer exists.");
  p.buildTeams = p.buildTeams.filter((t) => t.id !== id);
}
// Released or traded Pokémon take their builds with them.
export function pruneBuilds(p) {
  if (!p.builds?.length && !p.buildTeams?.length) return;
  ensureBuilds(p);
  const have = new Set(p.party.map((c) => c.id));
  p.builds = p.builds.filter((b) => have.has(b.pokemonId));
  const ids = new Set(p.builds.map((b) => b.id));
  p.buildTeams = p.buildTeams
    .map((t) => ({ ...t, slots: t.slots.filter((s) => have.has(s.pokemonId)).map((s) => (s.buildId && !ids.has(s.buildId) ? { ...s, buildId: null } : s)) }))
    .filter((t) => t.slots.length);
}

// A copy of the Pokémon wearing the build. Unknown, deleted or mismatched builds give the Pokémon back as it is.
export function applyBuild(p, c, buildId) {
  const choice = buildId && typeof buildId === "object" ? buildId : null;
  const id = choice ? choice.buildId : buildId;
  const b = id ? p?.builds?.find((x) => x.id === id && x.pokemonId === c?.id) : null;
  if (!b && !choice) return c;
  return { ...c, ...(b ? { ...applyBuildTraining(c,b.training), heldItem: b.item && ITEMS[b.item] ? b.item : null, moveIds: [...b.moves] } : {}), ...(choice && Object.hasOwn(choice, "item") ? { heldItem: choice.item || null } : {}) };
}
// The held item a Pokémon brings to a Frontier or friend battle, with or without a build.
export const effectiveItem = (p, c, buildId) => applyBuild(p, c, buildId).heldItem || null;
// Builds chosen for a team, as a { pokemonId: buildId } map: only for the picked Pokémon, only builds that belong to them.
export function pickBuilds(p, ids, builds) {
  const out = {};
  if (!builds || typeof builds !== "object") return out;
  for (const [pokemonId, value] of Object.entries(builds)) {
    if (!value) continue;
    if (!ids.includes(pokemonId)) throw Error("A build was chosen for a Pokémon that is not on the team.");
    const choice = typeof value === "object" && !Array.isArray(value) ? value : null;
    const buildId = choice ? choice.buildId : value;
    const build = buildId ? p.builds?.find(b => b.id === buildId && b.pokemonId === pokemonId) : null;
    if (buildId && !build) throw Error("A chosen build no longer exists.");
    if (build && !build.moves?.length) throw Error("Add at least one move to " + build.name + " before using it in battle.");
    if (choice) {
      if (!Object.hasOwn(choice, "item") || (choice.item !== null && (typeof choice.item !== "string" || !buildItemOk(p, choice.item)))) throw Error("Choose a held item you own.");
      out[pokemonId] = { buildId: buildId || null, item: choice.item };
    } else if (buildId) out[pokemonId] = String(buildId);
  }
  return out;
}

// Local-only snapshot. This is never included in the prompt; the server checks
// it so a reviewed replacement cannot overwrite a preset changed on another phone.
export function planTargetVersion(kind, record) {
  if (!record) return null;
  return JSON.stringify(kind === "build"
    ? [record.name, record.pokemonId, record.item || null, record.moves, record.training || null]
    : [record.name, record.slots.map(slot => [slot.pokemonId, slot.buildId || null])]);
}

// Exact move order is part of the preset. Prefer a team's current link when
// equivalent builds exist, and never match a build for a different Pokémon.
export function matchingPlanBuild(player, slot, linkedBuildId = null) {
  const matches = build => build.pokemonId === slot.pokemonId &&
    (build.item || null) === (slot.item || null) &&
    Array.isArray(build.moves) && build.moves.length === slot.moves.length &&
    build.moves.every((move, index) => move === slot.moves[index]);
  const builds = player.builds || [];
  return builds.find(build => build.id === linkedBuildId && matches(build)) ||
    builds.find(matches) || null;
}

// One action creates every preset and its team, or none. Reusing a request ID after a
// lost reply must not create another team. The draft arrays are not assigned until valid.
export function saveBuildPlan(p, data) {
  const { kind, name, slots, requestId, target } = data || {};
  if (typeof requestId !== "string" || !/^[a-f0-9]{32}$/.test(requestId)) throw Error("This build plan has no valid save request.");
  const known = Array.isArray(p.buildPlanRequests) ? p.buildPlanRequests : [];
  if (known.includes(requestId)) return;
  const low = kind === "team" ? 2 : 1;
  const high = kind === "team" ? BUILD_TEAM_SLOTS : 1;
  if (!["team", "build"].includes(kind) || typeof name !== "string" || !clean(name, "") ||
      !Array.isArray(slots) || slots.length < low || slots.length > high) throw Error("Choose a complete build or team.");
  if (slots.some(slot => !slot || typeof slot.pokemonId !== "string" ||
    typeof slot.name !== "string" || !clean(slot.name, "") || !Array.isArray(slot.moves) || !slot.moves.length ||
    slot.moves.some(move => typeof move !== "string") || new Set(slot.moves).size !== slot.moves.length ||
    !(slot.item === null || typeof slot.item === "string"))) throw Error("A recommended build is incomplete.");
  if (new Set(slots.map(slot => slot.pokemonId)).size !== slots.length) throw Error("Each Pokémon can be in a team once.");
  const items = slots.map(slot => slot.item).filter(Boolean);
  if (new Set(items).size !== items.length) throw Error("Choose a different held item for each teammate.");
  let old = null;
  if (target != null) {
    if (typeof target.id !== "string" || typeof target.version !== "string" || target.version.length > 2048)
      throw Error("Choose which saved preset to update.");
    old = (kind === "build" ? p.builds : p.buildTeams)?.find(record => record.id === target.id);
    if (!old || planTargetVersion(kind, old) !== target.version) throw Error("That saved preset changed. Reopen the recommendation before updating it.");
    if (kind === "build" && old.pokemonId !== slots[0].pokemonId) throw Error("A build stays with its Pokémon.");
  }
  const draft = { ...p, builds: (p.builds || []).map(record => ({ ...record })), buildTeams: (p.buildTeams || []).map(record => ({ ...record })) };
  const builds = slots.map(({ pokemonId, name, moves, item }) => {
    // Teams reuse exact builds from the collection without editing them.
    // Validate against current ownership, moves and items even when reusing.
    if (kind === "team") {
      const owned = draft.party.find(c => c.id === pokemonId);
      if (!owned) throw Error("Choose a Pokémon from your collection.");
      checked(draft, { moves, item }, owned);
      const linked = old?.slots.find(slot => slot.pokemonId === pokemonId)?.buildId;
      const matching = matchingPlanBuild(draft, { pokemonId, moves, item }, linked);
      if (matching) return matching;
    }
    return saveBuild(draft, kind === "build" && old
      ? { id: old.id, pokemonId, name: old.name, moves, item }
      : { pokemonId, name: kind === "build" ? data.name : name, moves, item });
  });
  if (kind === "team") saveBuildTeam(draft, { id: old?.id, name: old?.name || name, slots: builds.map(({ pokemonId, id }) => ({ pokemonId, buildId: id })) });
  p.builds = draft.builds;
  p.buildTeams = draft.buildTeams;
  p.buildCapacity = buildCapacity(draft);
  p.buildPlanRequests = [...known.slice(-31), requestId];
}
