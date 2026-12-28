import { idleReservationIds } from "./idle-sessions.js";
import { sameParty } from "./battle-safe.js";
import { daycareIds } from "./daycare.js";
import { applyParty } from "./storage.js";

export const SAVED_PARTY_LIMIT = 12;
export const SAVED_PARTY_NAME_LENGTH = 24;
export const listSavedParties = p => Array.isArray(p?.savedParties) ? p.savedParties : [];

export function savedPartyLocked(p, battleInProgress = false) {
  if (battleInProgress || p?.encounter) return "Finish your battle or encounter before changing your party.";
  if (p?.gymRun?.active || p?.leagueRun?.active) return "Finish or leave your Gym or League run before changing your party.";
  return "";
}

export function savedPartyIssue(p, ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 6 || new Set(ids).size !== ids.length)
    return "A party must have one to six different Pokémon.";
  const mons = new Map(p.party.map(mon => [mon.id, mon]));
  const daycare = new Set(daycareIds(p));
  const away = idleReservationIds(p);
  for (const id of ids) {
    const mon = mons.get(id);
    if (!mon) return "A Pokémon is no longer in your Collection.";
    const name = mon.nickname || mon.species || "A Pokémon";
    if (away.has(id)) return `${name} is away on an expedition.`;
    if (daycare.has(id)) return `${name} is at the Day Care.`;
  }
  return "";
}

function cleanName(value) {
  if (typeof value !== "string" || /[\u0000-\u001f\u007f]/.test(value)) throw Error("Enter a name for this party.");
  const name = value.trim().replace(/\s+/g, " ");
  if (!name || [...name].length > SAVED_PARTY_NAME_LENGTH)
    throw Error(`Use a name between 1 and ${SAVED_PARTY_NAME_LENGTH} characters.`);
  return name;
}

function checkedName(rows, name, exceptId) {
  const clean = cleanName(name);
  if (rows.some(row => row.id !== exceptId && row.name.toLowerCase() === clean.toLowerCase()))
    throw Error("You already have a saved party with that name.");
  return clean;
}

export function savedPartyUseIssue(p, ids, battleInProgress = false) {
  const problem = savedPartyLocked(p, battleInProgress) || savedPartyIssue(p, ids);
  if (problem) return problem;
  const activeAway = idleReservationIds(p);
  if (p.teamIds.some(id => activeAway.has(id) && !ids.includes(id)))
    return "Recall your expedition before changing that party member.";
  return "";
}

export function updateSavedParties(p, body, { battleInProgress = false } = {}) {
  const rows = listSavedParties(p), action = body?.action;
  if (!["save", "rename", "overwrite", "delete", "use"].includes(action))
    throw Error("Choose a saved party action.");
  const row = rows.find(entry => entry.id === body.id);
  if (action !== "save" && (!row || body.revision !== row.revision))
    throw Error("That saved party changed. Reopen Saved Parties and try again.");
  if (action === "use") {
    const problem = savedPartyUseIssue(p, row.ids, battleInProgress);
    if (problem) throw Error(problem);
    if (!sameParty(p, row.ids)) applyParty(p, row.ids);
    return;
  }
  if (action === "delete") {
    p.savedParties = rows.filter(entry => entry.id !== row.id);
    return;
  }
  if (action === "rename") {
    const name = checkedName(rows, body.name, row.id);
    p.savedParties = rows.map(entry => entry.id !== row.id ? entry : { ...row, name, revision: row.revision + 1 });
    return;
  }
  if (!sameParty(p, body.expectedIds)) throw Error("Your active party changed. Review it before saving.");
  const problem = savedPartyIssue(p, p.teamIds);
  if (problem) throw Error(problem);
  if (action === "overwrite") {
    p.savedParties = rows.map(entry => entry.id !== row.id ? entry : { ...row, ids: [...p.teamIds], revision: row.revision + 1 });
    return;
  }
  if (rows.length >= SAVED_PARTY_LIMIT)
    throw Error(`You can save up to ${SAVED_PARTY_LIMIT} parties.`);
  const name = checkedName(rows, body.name);
  p.savedParties = [...rows, { id: globalThis.crypto.randomUUID(), name, ids: [...p.teamIds], revision: 1 }];
}
