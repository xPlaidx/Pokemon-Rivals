import { idleSessions } from "./idle-sessions.js";
// Apply when a trainer first uses a client that supports retired items. Older
// builds can keep playing; the adopted save never returns to the old item pool.
import { addMoney } from "./money.js";
import { STACK_MAX } from "./stack.js";

export const RETIRED_ITEMS_VERSION = 1;
export const HEART_SCALE = "heartscale";
export const HEART_SCALE_VALUE = 200;
// Their former resale values, before removing them from shops.
export const EV_RESET_ITEM_VALUES = Object.freeze({evresetband: 1500, punchingbag: 10000});
export const isRetiredEVResetItem = id => Object.hasOwn(EV_RESET_ITEM_VALUES, id);
export const isRetiredItem = (p, id) => isRetiredEVResetItem(id) ||
  p?.retiredItemsVersion === RETIRED_ITEMS_VERSION && id === HEART_SCALE;

export function retireHeartScales(p, adopt = false) {
  if (!adopt && !isRetiredItem(p, HEART_SCALE)) return false;
  let changed = p.retiredItemsVersion !== RETIRED_ITEMS_VERSION;
  p.retiredItemsVersion = RETIRED_ITEMS_VERSION;
  // The Pokémart’s research upgrade only raised removed buy limits. A
  // completed project keeps its completion receipt and all bonus rewards.
  if (Object.hasOwn(p.oak?.projects || {}, "logistics")) {
    const points = p.oak.projects.logistics;
    if (!p.simulated && Number.isSafeInteger(points) && points > 0)
      p.research = (p.research || 0) + points;
    delete p.oak.projects.logistics;
    changed = true;
  }
  let credit = p.retiredHeartScaleCredit || 0;
  if (Object.hasOwn(p.items || {}, HEART_SCALE)) {
    const qty = p.items[HEART_SCALE];
    if (Number.isSafeInteger(qty) && qty > 0) credit += qty * HEART_SCALE_VALUE;
    delete p.items[HEART_SCALE];
    changed = true;
  }
  for (const mon of p.party || []) {
    if (mon.heldItem !== HEART_SCALE) continue;
    mon.heldItem = null;
    credit += HEART_SCALE_VALUE;
    changed = true;
  }
  // Away Pokémon and opponents are snapshots, not additional copies owned.
  for (const mon of [...idleSessions(p).flatMap(s => s.team || []), p.encounter]) {
    if (mon?.heldItem !== HEART_SCALE) continue;
    mon.heldItem = null;
    changed = true;
  }
  for (const build of p.builds || []) {
    if (build.item !== HEART_SCALE) continue;
    build.item = null;
    changed = true;
  }
  if (!p.simulated && credit > 0) {
    // Preserve any unused credit if the player is at the usual wallet cap.
    const remaining = credit - addMoney(p, credit);
    if (remaining !== (p.retiredHeartScaleCredit || 0)) {
      if (remaining) p.retiredHeartScaleCredit = remaining;
      else delete p.retiredHeartScaleCredit;
      changed = true;
    }
  }
  return changed;
}

// Put legacy stock through the former sell price once without touching trained EVs.
export function retireEVResetItems(p) {
  let changed = false, credit = p.retiredEVResetCredit || 0;
  for (const id of Object.keys(EV_RESET_ITEM_VALUES)) {
    if (!Object.hasOwn(p.items || {}, id)) continue;
    const quantity = p.items[id];
    if (Number.isSafeInteger(quantity) && quantity > 0) credit += Math.min(STACK_MAX, quantity) * EV_RESET_ITEM_VALUES[id];
    delete p.items[id];
    changed = true;
  }
  // Not holdable in any supported build; clear invalid old references without paying twice.
  for (const mon of [...(p.party || []), ...idleSessions(p).flatMap(s => s.team || []), p.encounter]) {
    if (!isRetiredEVResetItem(mon?.heldItem)) continue;
    mon.heldItem = null;
    changed = true;
  }
  for (const build of p.builds || []) {
    if (!isRetiredEVResetItem(build.item)) continue;
    build.item = null;
    changed = true;
  }
  const remaining = p.simulated ? 0 : credit > 0 ? credit - addMoney(p, credit) : 0;
  if (remaining !== (p.retiredEVResetCredit || 0)) {
    if (remaining) p.retiredEVResetCredit = remaining;
    else delete p.retiredEVResetCredit;
    changed = true;
  }
  return changed;
}
