import test from "node:test";
import assert from "node:assert/strict";
import {safariAreas,safariPool,safariFinds,safariBoostReasons,safariView,safariSearch,safariKeepSearching,startSafari,SAFARI_LOCATIONS,SAFARI_MODES,marshDailySpecies} from "../shared/safari.js";
const periods=["morning","day","night"];
const johto="johto-safari-zone",marsh="sinnoh-great-marsh",hoenn="hoenn-safari-zone";
const share=(area,mode,loc,view,species)=>{const slots=safariPool(area,mode,loc,view);const all=slots.reduce((n,s)=>n+s.weight,0);return all?slots.filter(s=>s.species===species).reduce((n,s)=>n+s.weight,0)/all:0;};
const allDay=(area,mode,loc,view,species)=>periods.map(time=>share(area,mode,loc,{...view,time},species));

test("all timed habitats and methods: arrows match their best window, never unchanged or absent species",()=>{
 let boostedCount=0,invariantCount=0;
 for(const loc of [johto,marsh])for(const area of safariAreas(loc))for(const mode of Object.keys(SAFARI_MODES))for(const time of periods){
   const view=loc===marsh?{time,day:20817,national:true}:{time};
   const finds=safariFinds(area.id,mode,loc,view);
   const marks=safariBoostReasons(area.id,mode,loc,view);
   for(const [species,reason] of marks){assert.ok(finds.some(f=>f.species===species&&f.share>0),loc+area.id+mode+time);boostedCount++;
    if(reason==="daily"){
      assert.equal(species,marshDailySpecies(view.day,area.id,view.national));
      assert.ok(share(area.id,mode,loc,view,species)>share(area.id,mode,loc,{...view,day:null},species));
    } else {
      const weights=allDay(area.id,mode,loc,view,species);
      assert.equal(reason,"window");assert.ok(Math.max(...weights)-Math.min(...weights)>1e-10);
      assert.ok(share(area.id,mode,loc,view,species)>=Math.max(...weights)-1e-10);
    }
   }
   for(const f of finds){
     const weights=allDay(area.id,mode,loc,view,f.species);
     if(Math.max(...weights)-Math.min(...weights)<1e-10&&marks.get(f.species)!=="daily"){assert.equal(marks.has(f.species),false);invariantCount++;}
     if(f.share>=Math.max(...weights)-1e-10&&f.share>Math.min(...weights)+1e-10)assert.ok(marks.has(f.species));
   }
 }
 assert.ok(boostedCount>50&&invariantCount>100);
 const day=safariBoostReasons("grassland","grass",johto,"day"),night=safariBoostReasons("grassland","grass",johto,"night");
 assert.equal(day.get("Nidoran-F"),"window");assert.equal(day.has("Nidorina"),false);
 assert.equal(night.get("Nidorina"),"window");assert.equal(night.has("Nidoran-F"),false);
 assert.equal(day.size,9);assert.equal(night.size,7);
});

test("static zone arrows use actual same-method encounter shares only among accessible habitats",()=>{
 const p={regionChampions:[],trainerBattles:{rival:{done:[]}},badges:[]};
 assert.equal(safariAreas(hoenn,p).length,4);
 assert.equal(safariBoostReasons("southeast","grass",hoenn,null,p).size,0);
 for(const [location,player] of [["safari-zone",p],[hoenn,p],[hoenn,{...p,regionChampions:["hoenn"]}]])for(const a of safariAreas(location,player))for(const mode of Object.keys(SAFARI_MODES)){
  const areas=safariAreas(location,player).filter(x=>safariPool(x.id,mode,location).length);
  const marks=safariBoostReasons(a.id,mode,location,null,player);
  for(const [species,reason] of marks){
   assert.equal(reason,"area");const actual=share(a.id,mode,location,null,species);
   const mean=areas.reduce((n,x)=>n+share(x.id,mode,location,null,species),0)/areas.length;
   assert.ok(actual>mean&&actual>=1.4*mean-1e-10);
  }
 }
 assert.equal(safariBoostReasons("center","fishing","safari-zone",null,p).size,0,"locked rod has no markers");
});
test("player local UTC offset controls exact boundaries; subsequent searches use the refreshed authoritative table",()=>{
 const at=(hour,min=0)=>Date.UTC(2026,11,31,hour,min);
 const p={name:"SafariWindowQA",simulated:true,tzOffset:360,badges:[],tickets:5,party:[{id:"starter",species:"Squirtle",level:5,xp:0}],teamIds:["starter"],pokedex:{seen:[],caught:[]},items:{}};
 for(const [utc,min,expected] of [[9,59,"night"],[10,0,"morning"],[15,59,"morning"],[16,0,"day"]])
  assert.equal(safariView(p,johto,at(utc,min)).time,expected);
 assert.equal(safariView(p,johto,Date.UTC(2027,0,1,1,59)).time,"day");
 assert.equal(safariView(p,johto,Date.UTC(2027,0,1,2)).time,"night");
 assert.equal(safariView({...p,tzOffset:-330},johto,at(4,29)).time,"morning");
 assert.equal(safariView({...p,tzOffset:-330},johto,at(4,30)).time,"day");
 assert.notEqual(safariView(p,marsh,Date.UTC(2027,0,1,5,59)).day,safariView(p,marsh,Date.UTC(2027,0,1,6)).day);
 const creature=(species,level)=>({id:species,species,level,shiny:false});
 startSafari(p,{location:johto,now:Date.UTC(2027,0,1,1,59)});
 safariSearch(p,{area:"grassland",mode:"grass"},{creature,randomInt:()=>0,now:Date.UTC(2027,0,1,1,59)});
 assert.equal(p.safari.encounter.mon.species,"Rattata");
 const before=p.safari.searches,balls=p.safari.balls,id=p.safari.encounter.mon.id;
 safariKeepSearching(p,{encounterId:id},{creature,randomInt:()=>0,now:Date.UTC(2027,0,1,2)});
 assert.equal(p.safari.encounter.mon.species,"Raticate");
 assert.equal(p.safari.searches,before-1);assert.equal(p.safari.balls,balls);
 assert.equal(safariBoostReasons("grassland","grass",johto,safariView(p,johto,Date.UTC(2027,0,1,2)),p).get("Raticate"),"window");
});

test("daily Marsh visitors only mark genuine increased shares and do not mark non-land methods",()=>{
 for(const day of [20817,20818,20819,20820])for(const national of [true,false])for(const area of safariAreas(marsh)){
  const visitor=marshDailySpecies(day,area.id,national);
  const view={time:"day",day,national};
  const increase=share(area.id,"grass",marsh,view,visitor)>share(area.id,"grass",marsh,{...view,day:null},visitor)+1e-10;
  assert.equal(safariBoostReasons(area.id,"grass",marsh,view).get(visitor)==="daily",increase);
  for(const mode of ["surf","fishing","oldrod","goodrod"])assert.ok([...safariBoostReasons(area.id,mode,marsh,view).values()].every(reason=>reason!=="daily"));
 }
});
