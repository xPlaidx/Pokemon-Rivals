import { idleBallReservation } from "./idle-sessions.js";
import { MART } from './mart-data.js';
import { compareItemTypes } from './item-types.js';
import { HEAL_ITEMS } from './condition.js';
export const MART_CATEGORIES = [
  ['all','All Items'], ['not-owned','Not Owned'], ['new','New'], ['heals','Heals'], ['status','Status'], ['tm','TM'],
  ['vitamins','Vitamins'], ['balls','Balls'], ['evolution','Evolution'], ['held','Held'], ['berries','Berries'],
];
export const MART_SORTS = [['alphabetical','Alphabetical'],['type','Type'],['price-high','Price high'],['price-low','Price low'],['most-used','Most used']];
export function martCategoryMatches(id, category) {
  const section = MART[id]?.section, rule = HEAL_ITEMS[id];
  if (category === 'all') return true;
  if (category === 'berries') return /berry$/.test(id);
  if (category === 'heals') return section === 'medicine' && !!(rule?.hp || rule?.revive || rule?.pp || (rule?.party && !rule.repel));
  if (category === 'status') return !!rule?.cure || section === 'battle';
  return section === ({tm:'tms',vitamins:'vitamins',balls:'balls',evolution:'evolution',held:'held'})[category];
}
export function sortMartRows(rows, sort, usage = {}, pinTicket = false) {
  const used = id => Number.isSafeInteger(usage?.[id]) && usage[id] > 0 ? usage[id] : 0;
  return [...rows].sort((a,b) => {
    if (pinTicket) {
      const pinned = id => id === 'ticket' ? 0 : id === 'centervoucher' ? 1 : 2;
      const order = pinned(a.id) - pinned(b.id);
      if (order) return order;
    }
    const rank = sort === 'type' ? compareItemTypes(a.id, b.id) : sort === 'price-high' ? b.price-a.price : sort === 'price-low' ? a.price-b.price : sort === 'most-used' ? used(b.id)-used(a.id) : 0;
    return rank || a.name.localeCompare(b.name, 'en', {sensitivity:'base',numeric:true});
  });
}

// The shop’s owned count includes Bag stock, wallet items and reusable TMs.
// Physically equipped items and reserved Ultra Balls are still owned, too.
export function martUnownedItems(rows, player) {
  const equipped = new Set((player.party || []).map(pokemon => pokemon?.heldItem).filter(Boolean));
  return rows.filter(({id, owned}) => owned === 0 && !equipped.has(id) &&
    !(id === 'ticket' && player.simulated) &&
    !idleBallReservation(player, ({basic:'balls',great:'great',ultra:'ultra'})[id] || id));
}
