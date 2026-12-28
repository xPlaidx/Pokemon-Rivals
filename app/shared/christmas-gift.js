import { addEgg } from "./eggs.js";
import { ensureItems } from "./items.js";
import { addMoney, MONEY_CAP } from "./money.js";
import { STACK_MAX } from "./stack.js";
export const CHRISTMAS_START = Date.parse("2026-12-25T06:00:00Z");
export const CHRISTMAS_END = Date.parse("2027-01-02T06:00:00Z");
export const CHRISTMAS_THEME_END = Date.parse("2026-12-28T06:00:00Z");
export const christmasThemeOpen = (now=Date.now()) => now >= CHRISTMAS_START && now < CHRISTMAS_THEME_END;
export const christmasOpen = (now=Date.now()) => now >= CHRISTMAS_START && now < CHRISTMAS_END;
export const CHRISTMAS_GIFT = Object.freeze({money:100000,research:5000,rarecandy:25,mastertrainingcandy:1});
export const christmasEligible = (p,now=Date.now()) => !!p && !p.simulated && !p.christmasGift2026?.claimedAt && christmasOpen(now);
export function christmasBlock(p) {
  if ((p?.money||0)+CHRISTMAS_GIFT.money>MONEY_CAP) return "Make room in your wallet for ₽100,000, then come back.";
  if (Object.entries({rarecandy:25,mastertrainingcandy:1}).some(([id,n])=>(p?.items?.[id]||0)+n>STACK_MAX)) return "Make room in your Bag for the training candies, then come back.";
  return "";
}
// Fixed server-side bundle; no client-provided amounts. Receipt survives reloads, devices, and retries.
export function claimChristmasGift(p,now=Date.now()) {
  if (p?.christmasGift2026?.claimedAt) return false;
  if (!christmasEligible(p,now)) throw Error("The Christmas delivery is no longer available.");
  if (p.encounter) throw Error("Finish your battle first.");
  const blocked=christmasBlock(p); if(blocked) throw Error(blocked);
  const egg=addEgg(p,{tier:"rare",source:"reward",now}); egg.guaranteedShiny=true;
  ensureItems(p);
  p.items.rarecandy=(p.items.rarecandy||0)+CHRISTMAS_GIFT.rarecandy;
  p.items.mastertrainingcandy=(p.items.mastertrainingcandy||0)+CHRISTMAS_GIFT.mastertrainingcandy;
  addMoney(p,CHRISTMAS_GIFT.money);
  p.research=(p.research||0)+CHRISTMAS_GIFT.research;
  p.christmasGift2026={claimedAt:now,eggId:egg.id};
  return true;
}
