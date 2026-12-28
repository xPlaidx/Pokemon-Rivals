// How a Pokémon changes form on purpose or by circumstance (Platinum's rules, from pret/pokeplatinum):
//   Rotom     takes an appliance form (Heat, Wash, Frost, Fan, Mow) in the Old Chateau, swapping its Thunder Shock for the
//             form's move (Overheat, Hydro Pump, Blizzard, Air Slash, Leaf Storm), and goes back to normal the same way.
//   Shaymin   takes its Sky Form from the Gracidea, by day, while it is not fainted or frozen. It goes back to Land Form
//             when it freezes, at night, or when it is stored in a box.
//   Burmy     changes cloak after a battle, by where it was fought (Wormadam keeps the cloak it evolved with).
// Giratina's and Arceus' forms follow what they hold (shared/forms.js syncHeldForm) and Cherrim's Sunshine is battle-only.
import { formOf, cloakFor, ROTOM_MOVES } from "./forms.js";
import { ownedMoves } from "./pokemon-growth.js";
import { isFaintedNow } from "./condition.js";
import { localHour } from "./time-of-day.js";
import { regionOpen } from "./region-content.js";
import { regionBadgeCount } from "./region-progress.js";
import { areaFor } from "./expeditions.js";
import { idleReserved } from "./items.js";

const owned = (p, id) => {
  const c = (p.party || []).find((c) => c.id === id);
  if (!c) throw Error("Choose an owned Pokémon.");
  return c;
};
const frozen = (c, now) => c.cond?.status === "frz" && (c.cond.hold || c.cond.statusUntil > now);

// Rotom's appliances are in the Old Chateau, which opens with Sinnoh's second badge.
export const OLD_CHATEAU = "sinnoh-old-chateau";
export function rotomCanChange(p) {
  if (!regionOpen(p, "sinnoh")) return false;
  return !!p.simulated || regionBadgeCount(p, "sinnoh") >= (areaFor(OLD_CHATEAU)?.badges ?? 2);
}
// Puts Rotom in `form` (0 = normal). The form's own move takes the place of the previous form's (or of Thunder Shock, or of
// the move named by `replace` when its four moves are all in use), as Platinum's Pokemon_SetRotomForm does.
export function changeRotomForm(p, id, form, replace = null) {
  const c = owned(p, id);
  if (c.species !== "Rotom") throw Error("Only Rotom can take an appliance.");
  if (!Number.isInteger(form) || form < 0 || form >= ROTOM_MOVES.length) throw Error("Choose one of the appliances.");
  if (idleReserved(p, id)) throw Error("This Pokémon is away on an idle expedition.");
  if (!rotomCanChange(p)) throw Error("Rotom’s appliances are in the Old Chateau. Reach it in Sinnoh first.");
  if (formOf("Rotom", c.form) === form) throw Error(form ? "Rotom is already in that appliance." : "Rotom is already in its normal form.");
  const moves = [...ownedMoves(c)];
  const wanted = ROTOM_MOVES[form];
  const formMoves = ROTOM_MOVES.filter(Boolean);
  let placed = !wanted;
  for (let i = 0; i < moves.length; i++) {
    if (!formMoves.includes(moves[i])) continue;
    if (!placed) {
      moves[i] = wanted;
      placed = true;
    } else {
      moves.splice(i--, 1);
    }
  }
  if (!placed) {
    if (moves.includes(wanted)) placed = true;
    else if (moves.length < 4) {
      moves.push(wanted);
      placed = true;
    } else {
      const at = moves.indexOf(replace);
      if (at < 0) throw Error("Rotom knows four moves. Choose one to forget for the appliance’s move.");
      moves[at] = wanted;
      placed = true;
    }
  }
  if (!moves.length) moves.push("thundershock");
  c.moveIds = moves;
  c.learnedMoveIds ??= [...moves];
  c.form = form;
  return c;
}

// Shaymin's Sky Form: by day (Platinum's clock: 4:00 to 20:00), not fainted, not frozen.
export const isSkyHour = (p, now = Date.now()) => {
  const hour = localHour(now, p?.tzOffset);
  return hour >= 4 && hour < 20;
};
export function useGracidea(p, id, now = Date.now()) {
  const c = owned(p, id);
  if (c.species !== "Shaymin") throw Error("Only Shaymin can use the Gracidea.");
  if (formOf("Shaymin", c.form) === 1) throw Error("Shaymin is already in its Sky Form.");
  if (!(p.teamIds || []).includes(id)) throw Error("Shaymin has to be in your party to use the Gracidea.");
  if (idleReserved(p, id)) throw Error("This Pokémon is away on an idle expedition.");
  if (isFaintedNow(c, now, !!p.simulated)) throw Error("A fainted Shaymin cannot change form.");
  if (frozen(c, now)) throw Error("A frozen Shaymin cannot change form.");
  if (!isSkyHour(p, now)) throw Error("Shaymin only takes its Sky Form during the day.");
  c.form = 1;
  return c;
}
// Sky Form lasts only as long as the conditions do. Call after loading a player and after battles.
export function settleForms(p, now = Date.now()) {
  const team = new Set(p.teamIds || []);
  let changed = false;
  for (const c of p.party || []) {
    if (c.species !== "Shaymin" || formOf("Shaymin", c.form) !== 1) continue;
    if (frozen(c, now) || !isSkyHour(p, now) || !team.has(c.id)) {
      c.form = 0;
      changed = true;
    }
  }
  return changed;
}

// After a battle the Burmy that fought change to the cloak of the place (not in link, Frontier or Safari battles).
export function settleCloaks(p, ids, terrain, kind = "wild") {
  const form = cloakFor(terrain, kind);
  const changed = [];
  for (const c of p.party || []) {
    if (c.species !== "Burmy" || !(ids || []).includes(c.id) || formOf("Burmy", c.form) === form) continue;
    c.form = form;
    changed.push(c.id);
  }
  return changed;
}
// The request body of POST pokemon/form: { action: "rotom", id, form, replace? } or { action: "gracidea", id }.
export function changeForm(p, body) {
  if (body?.action === "rotom") return changeRotomForm(p, String(body.id), body.form, body.replace ?? null);
  if (body?.action === "gracidea") return useGracidea(p, String(body.id));
  throw Error("Choose a form change.");
}
// The data behind the Pokémon details: which forms a record can be changed into, for the screen to offer.
export function formActions(p, c, now = Date.now()) {
  if (c.species === "Rotom") return { kind: "appliance", current: formOf("Rotom", c.form), available: rotomCanChange(p) };
  if (c.species === "Shaymin") {
    const sky = formOf("Shaymin", c.form) === 1;
    return {
      kind: "gracidea",
      current: sky ? 1 : 0,
      available: !sky && (p.teamIds || []).includes(c.id) && !isFaintedNow(c, now, !!p.simulated) && !frozen(c, now) && isSkyHour(p, now),
    };
  }
  return null;
}
