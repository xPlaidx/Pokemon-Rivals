// Boons added for the six-member expedition. A new climb opts into the
// expanded deck; persisted old climbs retain the original nine-card draw.
// The same ids also select stable, semantic icon treatments in the renderer.
export const PYRAMID_NEW_BOONS=Object.freeze([
 {id:"trailguard",label:"Trailguard",description:"Your lead starts wild and Trainer battles with +1 Defense until it switches."},
 {id:"steadyMind",label:"Steady Mind",description:"Your lead starts Elite battles with +1 Special Defense until it switches."},
 {id:"lastStand",label:"Last Stand",description:"Your lead starts battle with +1 Speed when at half HP or less; does not stack with Desperate Feather."},
 {id:"reserveTutor",label:"Reserve Tutor",description:"Living reserves gain 65% of normal battle EXP instead of 50%, still capped by the floor."},
 {id:"mentor",label:"Day Care Mentor",description:"Day Care training grants reserves up to 6 levels instead of 4, capped by the floor."},
 {id:"trailRations",label:"Trail Rations",description:"Living reserves recover 10% max HP after each victory."},
 {id:"secondWind",label:"Second Wind",description:"After Trainer victories, your most injured living active battler heals 15% max HP."},
 {id:"moveFocus",label:"Move Focus",description:"After wild or Trainer victories, restore up to 3 PP to the most depleted move on a living active battler."},
 {id:"campCraft",label:"Camp Craft",description:"Recovery rooms restore an additional 10% max HP and 10% max PP to living Pokémon."},
 {id:"wayfinder",label:"Wayfinder",description:"Mystery Event hazards deal 25% less HP damage; Ancient Map still caps total reduction at 50%."},
 {id:"scavenger",label:"Scavenger",description:"Find one extra ordinary run supply after every Mystery Event."},
 {id:"ballwright",label:"Ballwright",description:"Find one run Poké Ball after every two wild victories."},
 {id:"rapport",label:"Wild Rapport",description:"Wild catch chances increase by 8 percentage points, up to 95%."},
 {id:"pocketTrader",label:"Pocket Trader",description:"Supply Shop Potions, Ethers and Status Cures cost 20% less (total discounts capped at 40%)."},
 {id:"checkpointCache",label:"Checkpoint Cache",description:"Find one Potion and one Ether after each checkpoint before the summit."},
]);
export const expandedBoonActive=(run,id)=>run?.expeditionVersion===1&&run?.boonDeckVersion===1&&!!run.boons?.some(boon=>boon.id===id);
export const PYRAMID_BOON_ART=Object.freeze({
 medic:["heart","recovery"],merchant:["mart","economy"],scholar:["journal","growth"],
 calming:["handshake","capture"],prospector:["star","economy"],reserves:["backup","recovery"],
 herbal:["research","recovery"],forager:["bag","supplies"],rescue:["plus","recovery"],
 trailguard:["shield","combat"],steadyMind:["lock","combat"],lastStand:["steps","combat"],
 reserveTutor:["friends","growth"],mentor:["pokedex","growth"],trailRations:["gift","supplies"],
 secondWind:["refresh","recovery"],moveFocus:["battle","combat"],campCraft:["home","recovery"],
 wayfinder:["explore","exploration"],scavenger:["search","exploration"],ballwright:["ball","capture"],
 rapport:["collection","capture"],pocketTrader:["ticket","economy"],checkpointCache:["bell","supplies"],
});
