// The first published shared daily Pyramid seed was on 2026-12-29 (Beta
// 5.6.6 b591). Number civil days, not elapsed local hours or the private RNG.
// The number is display-only: it identifies the shared daily challenge; a
// repeat climb still receives its own independently generated private seed.
export const PYRAMID_DAILY_EPOCH = "2026-12-29";
const DAY_MS=86400000;
const midnight=day=>typeof day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(day)?Date.parse(day+"T00:00:00Z"):NaN;
export function pyramidDailySeedNumber(day){
 const date=midnight(day), first=midnight(PYRAMID_DAILY_EPOCH);
 if(!Number.isFinite(date)||date<first||new Date(date).toISOString().slice(0,10)!==day)return null;
 return Math.floor((date-first)/DAY_MS)+1;
}
