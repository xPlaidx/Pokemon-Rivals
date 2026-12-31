// Read-only public recap. Group each resolved action with its consequences,
// then newest action first. Never return the simulator's private HP/sets or
// pending choices; all visible health is rounded to public percentages.
import { Dex } from "@pkmn/sim";
import { statusNarration } from "./battle.js";
const spread = new Set(["allAdjacent", "allAdjacentFoes", "all", "foeSide", "allySide"]);
const statuses = { brn:"burned", par:"paralyzed", psn:"poisoned", tox:"badly poisoned", slp:"asleep", frz:"frozen" };
const stats = { atk:"Attack", def:"Defense", spa:"Sp. Atk", spd:"Sp. Def", spe:"Speed", accuracy:"accuracy", evasion:"evasion" };
const punctuation = s => String(s || "").replace(/[.!…]+$/, "");
const sourceName = raw => punctuation(String(raw || "").replace(/^\[from\]\s*(?:move: |ability: |item: )?/, ""));
const publicPct = value => {
  const match=String(value || "").match(/^(\d+)(?:\/(\d+))?/);
  if (!match) return null;
  const hp=Number(match[1]), max=Number(match[2]);
  return max>0 ? Math.ceil(hp/max*100) : hp===0 ? 0 : null;
};
export function friendTurnRecap(b, visibleSides = ["p1","p2","p3","p4"]) {
  if(!Array.isArray(b?.log))return [];
  const turns=[];
  for(let i=0;i<b.log.length;i++)if(b.log[i].startsWith("|turn|"))turns.push(i);
  if(!turns.length)return [];
  const actorOf = ident => {
    const key=String(ident || "").split(": ")[0],side=key.slice(0,2);
    if(!visibleSides.includes(side)||!b[side]?.name)return null;
    const name=String(ident).split(": ").slice(1).join(": ") || "Pokémon";
    return {key,side,name,text:`${b[side].name}'s ${name}`};
  };
  // The newest turn marker normally opens the next (unplayed) turn. When
  // forced switches are pending or the battle ended, this turn has actions.
  const last=turns.at(-1);
  const meaningful=b.log.slice(last+1).some(l=>/^\|(move|switch|drag|cant|-damage|-heal|faint)\|/.test(l)&&actorOf(l.split("|")[2]));
  const from=meaningful?last:turns.at(-2);
  if(from==null)return [];
  const groups=[];
  let active=null;
  const group=(title,target=null)=>{active={title,target,effects:[],hits:new Map(),modifiers:new Map()};groups.push(active);return active};
  const consequence=(text,g=active)=>{if(!text)return;const item=punctuation(text);if(g){if(!g.effects.some(e=>e===item))g.effects.push(item);}else group(item)};
  const findHitGroup = a => [...groups].reverse().find(g=>g.hits.has(a.key)) || null;
  for(let i=from+1;i<b.log.length;i++){
    const p=b.log[i].split("|"),kind=p[1],a=actorOf(p[2]),t=actorOf(p[4]);
    if(kind==="turn")break;
    // Use the public branch of each simulator split, never the owner's
    // branch (which can have private HP or other private fields). The
    // next physical line is the exact copy; the following one is public.
    if(kind==="split"){i++;continue;}
    // Older snapshots may duplicate a switch without a split marker.
    if(["switch","drag"].includes(kind)&&i>0){
      const prev=b.log[i-1].split("|"), split=b.log[i-2]?.startsWith("|split|");
      if(!split&&prev[1]===kind&&prev[2]===p[2]&&prev[3]===p[3])continue;
    }
    if(kind==="move"&&a){
      const isSpread=spread.has((b.dex||Dex).moves.get(p[3]).target);
      group(`${a.text} used ${p[3]}${t&&t.key!==a.key&&!isSpread?` on ${t.text}`:""}`,t);
    }else if(["switch","drag"].includes(kind)&&a){
      group(`${b[a.side].name} ${kind==="drag"?"was forced to send out":"sent out"} ${a.name}`);
    }else if(["-supereffective","-resisted","-crit"].includes(kind)&&a&&active){
      const label={"-supereffective":"super effective","-resisted":"not very effective","-crit":"critical hit"}[kind];
      const list=active.modifiers.get(a.key)||[]; if(!list.includes(label))list.push(label);active.modifiers.set(a.key,list);
      // For old log variants with a modifier immediately after damage, the
      // same target's group remains the owner of that modifier.
    }else if(kind==="-damage"&&a){
      const hp=publicPct(p[3]); if(hp==null)continue;
      const source=sourceName(p.find(x=>x.startsWith("[from]")));
      const g=source?group(`${a.text} took damage from ${source}`):(active||group(`${a.text} took damage`));
      const hit=g.hits.get(a.key)||{name:a.text,hp,count:0,fainted:false};hit.hp=hp; hit.count++;g.hits.set(a.key,hit);
      if(source)active=null;
    }else if(kind==="-heal"&&a){
      const hp=publicPct(p[3]);if(hp==null)continue;
      const source=sourceName(p.find(x=>x.startsWith("[from]")));
      consequence(`${a.text} recovered to ${hp}% HP${source?` via ${source}`:""}`,active||findHitGroup(a));
    }else if(kind==="faint"&&a){
      const g=findHitGroup(a);
      if(g)g.hits.get(a.key).fainted=true;
      else group(`${a.text} fainted`);
    }else if(kind==="-miss"&&a){
      const missed=actorOf(p[3]);consequence(missed?`${a.text} missed ${missed.text}`:`${a.text} missed`);
    }else if(kind==="-immune"&&a){
      consequence(`${a.text} was unaffected`);
    }else if(kind==="-fail"){
      consequence(a===null?"The move failed":`${a.text} could not complete the move`);
    }else if(["-status","-curestatus"].includes(kind)&&a&&statuses[p[3]]){
      consequence(kind==="-status"?`${a.text} became ${statuses[p[3]]}`:`${a.text} recovered from ${statuses[p[3]]==="asleep"?"sleep":statuses[p[3]]}`);
    }else if(["-boost","-unboost"].includes(kind)&&a){
      consequence(`${a.text}'s ${stats[p[3]]||p[3]} ${kind==="-boost"?"rose":"fell"}${Number(p[4])>1?` by ${p[4]} stages`:""}`);
    }else if(kind==="cant"&&a){
      const text=statusNarration(p);
      group(text?punctuation(text.replace(a.name.toUpperCase(),a.text)):`${a.text} could not move`);
    }else if(kind==="-weather"&&p[3]&&!p.includes("[upkeep]")){
      group(({RainDance:"Rain began",SunnyDay:"Sunlight turned harsh",Sandstorm:"A sandstorm began",Hail:"Hail began",none:"Weather cleared"})[p[3]]||"Weather changed");
    }else if(a&&["-start","-end","-activate","-prepare","-singleturn"].includes(kind)){
      const line=statusNarration(p);
      if(line)consequence(line.replace(a.name.toUpperCase(),a.text));
      else if(kind==="-singleturn"&&p[3]==="Protect")consequence(`${a.text} protected itself`);
    }else if(kind==="-enditem"&&a&&p.includes("[eat]"))consequence(`${a.text} ate its ${p[3]}`);
  }
  return groups.slice(-30).reverse().map(g=>{
    const impacts=[...g.hits.entries()].map(([key,h])=>{
      const marks=g.modifiers.get(key)||[];
      return `${h.name} ${h.fainted?"fainted":h.hp===0?"lost all HP":`→ ${h.hp}% HP`}${h.count>1?` (${h.count} hits)`:""}${marks.length?` (${marks.join(", ")})`:""}`;
    });
    const clauses=[...impacts,...g.effects];
    return `${punctuation(g.title)}${clauses.length?` · ${clauses.join("; ")}`:""}.`;
  });
}
