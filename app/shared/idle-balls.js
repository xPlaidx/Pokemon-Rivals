import { SPECIAL_BALLS, ballMultiplier } from "./balls.js";
import { catchChance } from "./economy.js";
import { STACK_MAX } from "./stack.js";

// Only ordinary and specialty balls are allowed. A Master Ball is too precious
// to automate and remains available exclusively through manual encounters.
export const idleSpecialBallIds = Object.keys(SPECIAL_BALLS);
export const countIdleSpecialBalls = stock => Object.values(stock || {}).reduce((sum,n)=>sum+n,0);
export function validateIdleSpecialBalls(p, input) {
  if (input === undefined) return {};
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Choose valid specialty balls.");
  const stock = {};
  for (const [id, n] of Object.entries(input)) {
    if (!Object.hasOwn(SPECIAL_BALLS, id) || !Number.isSafeInteger(n) || n < 0 || n > STACK_MAX || n > (p.items?.[id] || 0)) throw Error("Choose specialty ball amounts within your available inventory.");
    if (n) stock[id] = n;
  }
  return stock;
}
// Quick Balls are reserved exclusively for one opening throw per encounter.
// After weakening the target, choose the actual highest catch chance. Cheap
// regular balls win ties; otherwise order is deterministic for replay.
export function chooseIdleBall(stock, context, enemy, shiny, {opening = false} = {}) {
  if (opening) return stock.quickball > 0 ? "quickball" : null;
  let best = null, chance = -1;
  for (const id of ["basic","great","ultra",...idleSpecialBallIds]) {
    if (id === "quickball" || !(stock[id] > 0)) continue;
    const odds = catchChance(context.species, enemy, id, shiny, ballMultiplier(id,context));
    if (odds > chance) { best=id; chance=odds; }
  }
  return best;
}
