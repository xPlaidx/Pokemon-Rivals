// The first published shared daily Pyramid seed was on 2026-12-29 (Beta
// 5.6.6 b591). Number civil days, not elapsed local hours or the private RNG.
// The number is display-only: it identifies the shared daily challenge; a
// repeat climb still receives its own independently generated private seed.
export const PYRAMID_DAILY_EPOCH = "2026-12-29";
// Doubles daily challenge is a new namespace, introduced in the Dec 31
// design. Its civil-day ID is independent of the private random seed.
export const PYRAMID_DOUBLES_DAILY_EPOCH = "2026-12-31";
const DAY_MS=86400000;
const midnight=day=>typeof day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(day)?Date.parse(day+"T00:00:00Z"):NaN;
export function pyramidDailySeedNumber(day,mode="solo"){
 const date=midnight(day), first=midnight(mode==="doubles"?PYRAMID_DOUBLES_DAILY_EPOCH:PYRAMID_DAILY_EPOCH);
 if(!Number.isFinite(date)||date<first||new Date(date).toISOString().slice(0,10)!==day)return null;
 return Math.floor((date-first)/DAY_MS)+1;
}
export function pyramidDailySeedLabel(day,mode="solo"){
 const number=pyramidDailySeedNumber(day,mode);
 const name=mode==="doubles"?"Doubles Seed":"Seed";
 return number===null?name:name+" #"+number;
}
export function pyramidClimbDate(day){
 const date=midnight(day);
 return Number.isFinite(date)?new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(date)):null;
}
