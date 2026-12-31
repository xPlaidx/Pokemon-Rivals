// Ascensions are a permanent, per-starting-trio challenge. Order, nickname,
// shiny appearance, build, and later captures/evolutions are not part of the key.
export const PYRAMID_ASCENSION_VERSION=1;
export const MAX_PYRAMID_ASCENSION=10;
export const PYRAMID_BP=Object.freeze([2,2,2,3,3,3,4,4,4,6,3,3,3,3,3,4,4,4,4,8,4,4,4,4,4,4,4,5,5,10]);
export const pyramidAscensionRank=value=>Number.isInteger(value)&&value>=0&&value<=MAX_PYRAMID_ASCENSION?value:0;
export const pyramidTrioKey=names=>Array.isArray(names)&&names.length===3&&names.every(n=>typeof n==="string"&&n&&!n.includes("|"))&&new Set(names).size===3?[...names].sort().join("|"):null;
export function pyramidTrioAscension(records,names){
 const key=pyramidTrioKey(names),value=key&&Object.hasOwn(records||{},key)?records[key]:null;
 const highest=Number.isInteger(value)&&value>=0&&value<=MAX_PYRAMID_ASCENSION?value:null;
 return {key,highest,unlocked:highest===null?0:Math.min(MAX_PYRAMID_ASCENSION,highest+1)};
}
export function validatePyramidAscension(body,records,names){
 if(body.ascensionVersion===undefined&&body.ascension===undefined)return 0; // installed clients remain A0
 if(body.ascensionVersion!==PYRAMID_ASCENSION_VERSION||body.expeditionVersion!==1)throw Error("Update the app to choose a Pyramid ascension.");
 const rank=body.ascension;
 if(!Number.isInteger(rank)||rank<0||rank>MAX_PYRAMID_ASCENSION)throw Error("Choose a valid Pyramid ascension.");
 const {key,unlocked}=pyramidTrioAscension(records,names);
 if(!key||rank>unlocked)throw Error("Clear the previous ascension with this exact starting trio first.");
 return rank;
}
export function completePyramidAscension(state,run,reason){
 const rank=pyramidAscensionRank(run.ascension),key=pyramidTrioKey(run.startingFamilies);
 if(reason!=="victory"||run.cleared!==30||run.ascensionVersion!==PYRAMID_ASCENSION_VERSION||!key||!run.collectionVersion)return null;
 const prior=pyramidTrioAscension(state.ascensions,run.startingFamilies);
 if(rank>prior.unlocked||prior.highest!==null&&rank<=prior.highest)return null;
 (state.ascensions??={})[key]=rank;
 return {cleared:rank,next:rank<MAX_PYRAMID_ASCENSION?rank+1:null};
}
// Cumulative rounding distributes the exact advertised multiplier across
// floors; no per-floor ceiling inflation. The existing shared daily cap
// is still reserved and enforced at checkpoint/extraction settlement.
const scaled=(base,rank)=>Math.floor(base*(100+10*pyramidAscensionRank(rank))/100);
export const pyramidAscensionPotential=rank=>scaled(PYRAMID_BP.reduce((sum,n)=>sum+n,0),rank);
export function pyramidFloorBP(floor,rank=0){
 if(!Number.isInteger(floor)||floor<1||floor>PYRAMID_BP.length)return 0;
 const prefix=PYRAMID_BP.slice(0,floor-1).reduce((sum,n)=>sum+n,0);
 return scaled(prefix+PYRAMID_BP[floor-1],rank)-scaled(prefix,rank);
}
// Deterministic training pressure is applied only to non-wild opponents,
// after the original seeded species draw. All six EVs = 48 per rank,
// at A10 a legal 480 total; level bonus ramps gently with depth.
export const pyramidAscensionEV=rank=>pyramidAscensionRank(rank)*8;
export const pyramidAscensionLevelBonus=(rank,floor)=>Math.ceil(pyramidAscensionRank(rank)*(10+Math.max(1,Math.min(30,floor)))/40);

// Explicit, once-per-eligible-entry summit incentive. This is separate from
// ordinary floor BP and never changes or consumes the shared daily allowance.
export const pyramidSummitBonus=rank=>pyramidAscensionRank(rank)*5;
export function earnedPyramidSummitBonus(run,reason){
 return reason==="victory"&&run.cleared===30&&run.rewardEligible===true&&run.ascensionVersion===PYRAMID_ASCENSION_VERSION?pyramidSummitBonus(run.ascension):0;
}
