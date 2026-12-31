import test from "node:test";
import assert from "node:assert/strict";
import {Battle} from "@pkmn/sim";
import {friendTurnRecap} from "../shared/friend-turn-recap.js";
import {createFfaBattle,commitFfa,ffaSnapshot} from "../shared/ffa.js";
import {createQuadsBattle,commitQuads,quadsSnapshot} from "../shared/quads.js";

const mon=(species,moves=["splash"],extra={})=>({species,level:50,moves,ability:"No Ability",nature:"Hardy",...extra});
const fixture=(format)=>{
 const teams=[[mon("Swampert",["earthquake","surf"]),mon("Shuckle")],[mon("Snorlax"),mon("Pikachu")],[mon("Snorlax")],[mon("Snorlax")]];
 const names=["Alpha","Bravo","Charlie","Delta"];
 if(format==="ffa")return createFfaBattle(teams.slice(0,3).map((team,i)=>({name:names[i],team})),{seed:[1,2,3,4]});
 if(format==="quads")return createQuadsBattle(teams.map((team,i)=>({name:names[i],team})),{seed:[1,2,3,4]});
 const b=new Battle({formatid:format==="singles"?"gen4customgame":"gen4doublescustomgame",seed:[1,2,3,4]});
 b.setPlayer("p1",{name:names[0],team:teams[0]});b.setPlayer("p2",{name:names[1],team:teams[1]});return b;
};
for(const format of ["singles","doubles","ffa","quads"])test(format+" actual turn recap groups attack and effects and hides private choices/HP",()=>{
 const b=fixture(format);
 const visible=format==="ffa"?["p1","p2","p3"]:format==="quads"?["p1","p2","p3","p4"]:["p1","p2"];
 const read=()=>format==="ffa"?ffaSnapshot(b).recap:format==="quads"?quadsSnapshot(b).recap:friendTurnRecap(b,visible);
 assert.deepEqual(read(),[],"initial send-outs are not a completed turn");
 b.p1.choose(format==="doubles"?"move 1, move 1":"move 1");
 assert.deepEqual(read(),[],"pending choices are never read");
 for(const id of visible.slice(1))assert.ok(b[id].choose(format==="doubles"?"move 1, move 1":"move 1"));
 if(format==="ffa")commitFfa(b);else if(format==="quads")commitQuads(b);else b.commitChoices();
 const rows=read();
 assert.equal(rows.filter(x=>x.includes("used Earthquake")).length,1,rows.join("\n"));
 const attack=rows.find(x=>x.includes("used Earthquake"));
 assert.match(attack,/HP/);assert.equal(/\d+\/\d+/.test(rows.join("")),false);
 assert.equal(rows.some(x=>x.includes("Ghost")),false);
 assert.equal(rows.some(x=>/^It was |^A critical hit/.test(x)),false);
 const raw=JSON.stringify(b.log);read();assert.equal(JSON.stringify(b.log),raw);
});
test("latest-first groups switch, multi-target impacts, effectiveness, critical and faint; duplicate split damage hidden",()=>{
 const b={p1:{name:"Alpha"},p2:{name:"Bravo"},p3:{name:"Charlie"},p4:{name:"Ghost"},log:[
  "|turn|1","|move|p1a: Swampert|Surf|p2a: Charmander|[spread] p2a,p3a",
  "|-supereffective|p2a: Charmander","|split|p2","|-damage|p2a: Charmander|0 fnt","|-damage|p2a: Charmander|0 fnt",
  "|-resisted|p3a: Squirtle","|-crit|p3a: Squirtle","|split|p3","|-damage|p3a: Squirtle|135/217|[from] item: Private Secret","|-damage|p3a: Squirtle|63/100",
  "|faint|p2a: Charmander","|split|p2","|switch|p2a: Pikachu|Pikachu, L50|127/127","|switch|p2a: Pikachu|Pikachu, L50|100/100",
  "|turn|2"]};
 const rows=friendTurnRecap(b,["p1","p2","p3"]);
 assert.deepEqual(rows,["Bravo sent out Pikachu.","Alpha's Swampert used Surf · Bravo's Charmander fainted (super effective); Charlie's Squirtle → 63% HP (not very effective, critical hit)."]);
 assert.equal(rows.join("").includes("135/217"),false);
 assert.equal(rows.join("").includes("Private Secret"),false);
 b.log.push("|move|p1a: Swampert|Earthquake|p3a: Squirtle","|-damage|p3a: Squirtle|0 fnt","|faint|p3a: Squirtle");
 assert.match(friendTurnRecap(b,["p1","p2","p3"])[0],/Earthquake.*fainted/);
 assert.equal(friendTurnRecap(b,["p1","p2","p3"]).length,1);
});
