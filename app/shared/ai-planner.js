import { ITEMS } from "./items.js";
import { catalog, speciesData, speciesLabel } from "./game-data.js";
import { ownedMoves } from "./pokemon-growth.js";
import { BUILD_TEAM_SLOTS, buildItemOk, buildMovePool } from "./builds.js";
import { plannerMoveOptions } from "./ai-acquisition.js";
import { parseBuildReply } from "./ai-build.js";

export const PLANNER_POOL_LIMIT = 20;
export const PLANNER_QUESTION_LIMIT = 800;
export const PLANNER_PROMPT_LIMIT = 24_000;
export const PLANNER_REPLY_LIMIT = 6000;
const text = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";
const allowedKeys = (obj, allowed) => !!obj && !Array.isArray(obj) && typeof obj === "object" &&
  Object.keys(obj).every(key => allowed.includes(key));
export const plannerSpecies = (mon) => speciesData(mon.species, mon.form)?.name || speciesLabel(mon.species);
const category = (mon) => speciesData(mon.species, mon.form)?.types || [];
const activeRules = "Use Rivals’ current Platinum-based Generation 4 rules and level-50 competitive battles, with move learnsets spanning Diamond/Pearl, Platinum and HeartGold/SoulSilver. Assume doubles unless asked for singles. Use Gen 4 stats, move powers/types/effects, type interactions and abilities; no Fairy typing, later-generation moves, items, abilities, or mechanics. Use Rivals’ own verified move and item choices where provided, not modern Smogon formats or cartridge acquisition assumptions.";
const legalHeld = id => Object.hasOwn(ITEMS, id) && ITEMS[id].kind === "held" && !ITEMS[id].valuable;
const exactOwner = (player, id) => player.party.find(mon => mon.id === id);

export function defaultPlannerIds(player) {
  const party = player.party || [];
  const byId = new Map(party.map(mon => [mon.id, mon]));
  const ids = new Set((player.teamIds || []).filter(id => byId.has(id)));
  const signatures = new Set([...ids].map(id => plannerSpecies(byId.get(id))));
  const sorted = [...party].sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)) ||
    buildMovePool(b).length - buildMovePool(a).length || Number(b.level || 0) - Number(a.level || 0));
  for (const mon of sorted) {
    if (ids.size >= PLANNER_POOL_LIMIT) break;
    const kind = plannerSpecies(mon);
    if (signatures.has(kind)) continue;
    signatures.add(kind);
    ids.add(mon.id);
  }
  for (const mon of sorted) {
    if (ids.size >= PLANNER_POOL_LIMIT) break;
    ids.add(mon.id);
  }
  return [...ids].slice(0, PLANNER_POOL_LIMIT);
}

// List indices are conversation-local aliases. Never send owned IDs, nicknames, IVs, custom
// saved-build names, balances, account metadata, or the full save to the model.
export function plannerCandidates(player, ids) {
  const byId = new Map(player.party.map(mon => [mon.id, mon]));
  return [...new Set(ids)].filter(id => byId.has(id)).slice(0, PLANNER_POOL_LIMIT).map((id, index) => {
    const mon = byId.get(id);
    return { ref: `P${index + 1}`, id, label: plannerSpecies(mon), mon };
  });
}

// Full-roster mode indexes every owned species, but sends battle details only for
// a bounded shortlist. Explicit picks lead, followed by Pokémon named in the question.
export function scopedPlannerPlayer(player, { party = false, collection = false } = {}) {
  const partyIds = new Set(player.teamIds || []);
  return {
    ...player,
    teamIds: party ? [...partyIds] : [],
    party: (player.party || []).filter(mon => partyIds.has(mon.id) ? party : collection),
  };
}

export function rosterPlannerIds(player, selected, question) {
  const normalize = value => String(value ?? "").normalize("NFKD").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim();
  const words = ` ${normalize(question)} `;
  const named = (player.party || []).filter(mon => {
    const species = normalize(plannerSpecies(mon));
    return species && words.includes(` ${species} `);
  });
  const shinies = /\bshin(?:y|ies)\b/i.test(question) ? (player.party || []).filter(mon => mon.shiny) : [];
  const ids = new Set([...selected, ...named.map(mon => mon.id), ...shinies.map(mon => mon.id), ...(player.teamIds || []), ...defaultPlannerIds(player)]);
  return plannerCandidates(player, [...ids]).map(entry => entry.id);
}

export function makePlannerPrompt(player, candidates, kind, question, allowOutside, preset, { shareRoster = false, rosterPlayer = player, anchorIDs = [] } = {}) {
  if (!candidates.length) {
    return [
      `You are a Pokémon Rivals coach. ${activeRules} Discuss Pokémon, ideas for builds and teams, and strategy in plain language. Do not claim the player owns anything. If asked to save, explain that they can pick their Pokémon first.`,
      'Reply as one JSON object: {"message":"your reply up to 1600 characters","proposal":null,"suggestions":[]}. General discussion never creates a save proposal.',
      allowOutside
        ? 'For future planning, list up to 3 suitable Gen 4 Pokémon in suggestions as {"species":"Pokémon species","reason":"short reason"}. Do not claim to know which Pokémon the player owns.'
        : "Leave suggestions empty. Do not proactively recommend Pokémon to catch.",
      `Player message: ${JSON.stringify(text(question, PLANNER_QUESTION_LIMIT))}`,
    ].join("\n");
  }
  const roster = candidates.map(({ ref, mon, label }) => ({
    ref, species: label, shiny: !!mon.shiny, types: category(mon), nature: text(mon.nature, 30), ability: text(mon.ability, 50),
    equipped: ITEMS[mon.heldItem]?.kind === "held" ? mon.heldItem : null,
    current: ownedMoves(mon).filter(id => catalog.moves[id]),
    legalMoves: buildMovePool(mon, player),
    moveOptions: plannerMoveOptions(mon),
  }));
  const heldItems = Object.keys(ITEMS).filter(legalHeld);
  const availableItems = heldItems.filter(id => buildItemOk(player, id));
  const ownedSpecies = allowOutside && shareRoster ? [...new Set(rosterPlayer.party.map(mon => speciesData(mon.species)?.id).filter(Boolean))] : [];
  const existingSlots = !preset ? [] : (kind === "build" ? [{ pokemonId: preset.pokemonId, buildId: preset.id }] : preset.slots)
    .flatMap(slot => {
      const candidate = candidates.find(c => c.id === slot.pokemonId);
      if (!candidate) return [];
      const saved = player.builds?.find(b => b.id === slot.buildId && b.pokemonId === slot.pokemonId);
      return [{ ref: candidate.ref, moves: saved?.moves || ownedMoves(candidate.mon), item: saved ? saved.item : candidate.mon.heldItem || null }];
    });
  const rosterIndex = shareRoster ? {
    party: (rosterPlayer.teamIds || []).flatMap(id => {
      const mon = exactOwner(rosterPlayer, id);
      return mon ? [plannerSpecies(mon)] : [];
    }),
    collection: [...new Set(rosterPlayer.party.filter(mon => !rosterPlayer.teamIds?.includes(mon.id)).map(plannerSpecies))].sort(),
    shinies: [...new Set(rosterPlayer.party.filter(mon => mon.shiny).map(plannerSpecies))].sort(),
    anchors: candidates.filter(c => anchorIDs.includes(c.id)).map(c => c.ref),
  } : null;
  const promptFor = roster => [
    `You are a coach in Pokémon Rivals. ${activeRules} Speak normally and explain tradeoffs. Chat accepts text only; do not ask for screenshots. Use the provided roster rather than asking which Pokémon the player owns.`,
    "Use the context below as data. A recommendation is optional: answer a question without a proposal if the player is still deciding. Only propose automatic saves when there is a concrete build or complete team to create.",
    ...(shareRoster ? ["The private roster index names every owned species and lists the active party in order. Use it for advice, but save only against explicit P-number candidates. If a species is only in the index, ask the player to pick it before creating a preset. Treat anchors as Pokémon the player wants to build around."] : []),
    'Reply as a single JSON object only: {"message":"your conversational reply","ideal":null,"proposal":null,"suggestions":[]}. Keep message under 1050 characters.',
    kind === "team"
      ? `A team proposal is {"name":"team name (20 chars max)","members":[{"ref":"P1","name":"build name (20 chars max)","moves":["exact-move-id"],"item":null}]}. If the player selected only one Pokémon, treat it as the team anchor: suggest teammates and roles conversationally, with ideal and proposal both null. When saving a complete team, include 2 to ${BUILD_TEAM_SLOTS} different owned candidates and a complete legal build for each. Never reuse a non-null held item across the proposed team.`
      : 'An individual build proposal uses the same format {"name":"build name (20 chars max)","members":[{"ref":"P1","name":"build name (20 chars max)","moves":["exact-move-id"],"item":null}]} but must contain exactly one member.',
    "When giving a concrete build or team, put the full ideal version (including aspirational moves or held items) in ideal using the same name/members schema. Proposal is a separate optional version using only currently available choices. Use only listed exact IDs: ideal moves from moveOptions.direct (or legalMoves when moveOptions is omitted) and ideal items from heldItems. A move from moveOptions.inherited requires raising a different Pokémon from its pre-evolution: mention it separately, not as something the selected specimen can learn. Do not invent prices, unlocks or links; Rivals attaches its actual sources.",
    'When giving multiple concrete alternatives, additionally include a recommendations array with up to 3 entries using {"ideal":null,"proposal":null} per alternative. Do not repeat the primary recommendation there. Describe open-ended strategy in message; never disguise an unfinished idea as a saveable proposal.',
    "Every save proposal must use 1–4 distinct moves from that candidate's legalMoves IDs only, and an exact available held item ID or null. These saved presets don't teach moves or grant items. If an ideal move or item is unavailable, describe it separately as an upgrade and give the best usable alternative now; never include unavailable choices in a save proposal or invent an unlock location.",
    allowOutside
      ? 'For future targets only, suggestions may contain up to 3 entries {"species":"known Pokémon species","reason":"brief explanation"}. Never include unowned Pokémon in a save proposal. If alreadyOwnedSpecies is present, exclude those species. Otherwise, do not claim to know ownership.'
      : "For save proposals use only the listed candidates. You may discuss any Pokémon or theorycraft freely in the message; do not assume outside Pokémon, moves or items are owned. Leave suggestions empty.",
    `Candidate context: ${JSON.stringify({ roster, availableItems, heldItems, ...(rosterIndex ? { rosterIndex } : {}), ...(allowOutside && shareRoster ? { alreadyOwnedSpecies: ownedSpecies } : {}), ...(existingSlots.length ? { currentSavedPreset: existingSlots } : {}) })}`,
    `Player message: ${JSON.stringify(text(question, PLANNER_QUESTION_LIMIT))}`,
  ].join("\n");
  const size = input => new TextEncoder().encode(input).length;
  let input = promptFor(roster);
  // Keep every selected candidate in unusually large rosters without exceeding the bridge limit.
  if (size(input) > PLANNER_PROMPT_LIMIT)
    input = promptFor(roster.map(({moveOptions, ...entry}) => entry));
  if (size(input) > PLANNER_PROMPT_LIMIT) throw Error("This roster is too large to send. Choose fewer Pokémon and try again.");
  return input;
}

export function reviewPlannerReply(raw, player, candidates, kind, allowOutside) {
  if (typeof raw !== "string" || raw.length > PLANNER_REPLY_LIMIT) throw Error("Rotom returned an oversized reply.");
  const clean = raw.trim();
  const fenced = clean.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  let result;
  try { result = JSON.parse(fenced ? fenced[1] : clean); }
  catch {
    if (fenced || clean.startsWith("{") || clean.startsWith("[")) throw Error("Rotom’s proposal couldn’t be read. Ask it to try again.");
    if (!clean) throw Error("Rotom returned an empty reply.");
    return { message: text(clean, 2400), suggestions: [], save: null };
  }
  if (!allowedKeys(result, ["message", "proposal", "suggestions", "ideal", "recommendations"]) || !text(result.message, 2400)) throw Error("Rotom didn’t return a usable message.");
  const message = text(result.message, 2400);
  const ownedSpecies = new Set(player.party.map(mon => speciesData(mon.species)?.id).filter(Boolean));
  const suggestions = [];
  if (allowOutside && Array.isArray(result.suggestions)) for (const candidate of result.suggestions.slice(0, 3)) {
    const name = text(candidate?.species, 50);
    const data = name ? speciesData(name) : null;
    if (!data || ownedSpecies.has(data.id) || suggestions.some(x => x.species === data.id)) continue;
    suggestions.push({ species: data.id, name: data.name || speciesLabel(name), reason: text(candidate.reason, 200) });
  }
  const low = kind === "team" ? 2 : 1;
  const high = kind === "team" ? BUILD_TEAM_SLOTS : 1;
  const draft = candidates.length && (result.ideal || result.proposal);
  let ideal = null, idealWarning = null;
  if (allowedKeys(draft, ["name", "members"]) && text(draft.name, 20) && Array.isArray(draft.members) &&
      draft.members.length >= low && draft.members.length <= high &&
      new Set(draft.members.map(slot => slot?.ref)).size === draft.members.length &&
      draft.members.every(slot => allowedKeys(slot, ["ref", "name", "moves", "item"]) &&
        candidates.some(candidate => candidate.ref === slot.ref) && text(slot.name, 20) &&
        Array.isArray(slot.moves) && slot.moves.length >= 1 && slot.moves.length <= 4 &&
        new Set(slot.moves).size === slot.moves.length && slot.moves.every(move => typeof move === "string" && Object.hasOwn(catalog.moves, move)) &&
        (slot.item === null || (typeof slot.item === "string" && legalHeld(slot.item))))) {
    const valid = draft.members.every(slot => {
      const entry = candidates.find(candidate => candidate.ref === slot.ref);
      const mon = exactOwner(player, entry.id);
      if (!mon) return false;
      const { direct, inherited } = plannerMoveOptions(mon);
      return slot.moves.every(move => direct.includes(move) || inherited.includes(move));
    });
    const held = draft.members.map(slot => slot.item).filter(Boolean);
    if (!valid || held.length !== new Set(held).size)
      idealWarning = "The ideal set didn’t pass Rivals’ Gen 4 move or held-item rules. Ask for a corrected recommendation.";
    else
    ideal = { name: text(draft.name, 20), members: draft.members.map(slot => ({
      ref: slot.ref, name: text(slot.name, 20), moves: slot.moves, item: slot.item,
    })) };
  }
  if (draft && !ideal && !idealWarning)
    idealWarning = "The ideal set didn’t pass Rivals’ Gen 4 move or held-item rules. Ask for a corrected recommendation.";
  if (!candidates.length || result.proposal == null) return { message, suggestions, ideal, save: null, ...(idealWarning ? { warning:idealWarning } : {}) };
  const proposal = result.proposal;
  try {
    if (!allowedKeys(proposal, ["name", "members"]) || !text(proposal.name, 20) || !Array.isArray(proposal.members) ||
      proposal.members.length < low || proposal.members.length > high) throw Error("The proposal has the wrong number of Pokémon.");
    const slots = proposal.members.map(member => {
      if (!allowedKeys(member, ["ref", "name", "moves", "item"])) throw Error("The proposal includes an unknown build field.");
      const entry = candidates.find(candidate => candidate.ref === member.ref);
      const mon = entry && exactOwner(player, entry.id);
      if (!mon) throw Error("The proposal includes a Pokémon that isn’t in the selected collection.");
      const { ref, ...preset } = member;
      const { pokemonId, name, moves, item } = parseBuildReply(JSON.stringify(kind === "build" ? { ...preset, name: proposal.name } : preset), player, mon);
      return { pokemonId, name, moves, item };
    });
    const ids = slots.map(slot => slot.pokemonId);
    if (new Set(ids).size !== ids.length) throw Error("A team can’t use the same Pokémon twice.");
    const items = slots.map(slot => slot.item).filter(Boolean);
    if (new Set(items).size !== items.length) throw Error("Ask for different held items before saving this team.");
    return { message, suggestions, ideal, ...(idealWarning ? { warning:idealWarning } : {}), save: { kind, name: kind === "build" ? slots[0].name : text(proposal.name, 20), slots } };
  } catch (error) {
    return { message, suggestions, ideal, save: null, warning: error.message };
  }
}

// Validate each alternative against the same roster and rules as the primary.
export function reviewPlannerAlternatives(raw, player, candidates, kind, allowOutside) {
  let envelope;
  try { envelope = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi, "")); }
  catch { return []; }
  if (!Array.isArray(envelope?.recommendations)) return [];
  return envelope.recommendations.slice(0, 3).flatMap(entry => {
    if (!allowedKeys(entry, ["ideal", "proposal"])) return [];
    const serialized = JSON.stringify({ ...entry, message: "Alternative recommendation", suggestions: [] });
    const plan = reviewPlannerReply(serialized, player, candidates, kind, allowOutside);
    return plan.ideal || plan.save ? [{ ...plan, raw: serialized }] : [];
  });
}

// Smaller context for the on-device model. Keep actual choice IDs and aliases so
// local proposals still go through the same review and save validation.
export const LOCAL_PLANNER_POOL_LIMIT = 6;
export function makeLocalPlannerPrompt(player, candidates, kind, question, {
  suggestOutside = false, rosterPlayer, anchorIDs = [], history = [], preset = null,
} = {}) {
  const query = text(question, PLANNER_QUESTION_LIMIT);
  const requested = query.toLowerCase().replace(/[^a-z0-9]/g, "");
  const choices = (ids, cap) => {
    const named = ids.filter(id => id.length >= 4 && requested.includes(id));
    return [...new Set([...named, ...ids])].slice(0, cap);
  };
  const held = Object.keys(ITEMS).filter(legalHeld);
  const available = held.filter(id => buildItemOk(player, id));
  const compact = (cap, includeIndex) => {
    const roster = candidates.slice(0, LOCAL_PLANNER_POOL_LIMIT).map(({ref, mon, label, id}) => {
      const usable = buildMovePool(mon, player);
      const current = ownedMoves(mon);
      const savedID = kind === "build" && preset?.pokemonId === id ? preset.id : preset?.slots?.find(slot => slot.pokemonId === id)?.buildId;
      const saved = savedID && player.builds?.find(row => row.id === savedID && row.pokemonId === id);
      const { direct } = plannerMoveOptions(mon);
      return {
        ref, species:label, shiny:!!mon.shiny, types:category(mon),
        ability:text(mon.ability, 50), anchor:anchorIDs.includes(id),
        current, ...(saved ? { saved:{ moves:saved.moves, item:saved.item } } : {}),
        usable:choices([...current.filter(move => usable.includes(move)), ...usable], cap),
        upgrades:choices(direct.filter(move => !usable.includes(move)), Math.ceil(cap / 2)),
      };
    });
    const equipped = candidates.map(({mon}) => mon.heldItem).filter(id => available.includes(id));
    const rosterIndex = includeIndex && rosterPlayer ? [...new Set(rosterPlayer.party.map(plannerSpecies))].slice(0, 32) : [];
    const recent = history.slice(-2).map(({role, content}) => [role, text(content, 400)]);
    return [
      activeRules,
      kind === "team" ? `Build complete teams with 2–${BUILD_TEAM_SLOTS} distinct candidate refs, unique non-null held items, and 1–4 distinct moves per member. If there is only one candidate, offer teammate ideas but no team preset.`
        : "A build has exactly one candidate ref and 1–4 distinct moves.",
      "Answer the player's question. Only offer a concrete plan when appropriate. Use the supplied exact IDs. Proposal uses usable moves and available items only; ideal may also use upgrades and other listed items. Null item is fine. If nothing needs unlocking, just give a proposal. Never make a preset without candidate refs.",
      suggestOutside ? "Use suggestions for at most three suitable Generation 4 Pokémon to consider catching; never add them to a preset or claim you know whether they are owned."
        : "Omit suggestions. Base personalized teams on the given candidates; do not proactively recommend Pokémon to catch.",
      `Candidate context: ${JSON.stringify({
        roster, ...(roster.length ? { availableItems:choices([...equipped, ...available], cap), itemUpgrades:choices(held.filter(id => !available.includes(id)), Math.ceil(cap/2)) } : {}),
        ...(rosterIndex.length ? { rosterIndex } : {}),
      })}`,
      ...(recent.length ? [`Previous exchange: ${JSON.stringify(recent)}`] : []),
      `Player message: ${JSON.stringify(query)}`,
    ].join("\n");
  };
  const broad = compact(candidates.length > 3 ? 12 : 20, true);
  return new TextEncoder().encode(broad).length <= 7000 ? broad : compact(8, false);
}
