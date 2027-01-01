import React,{useLayoutEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Icon} from "./art";
import {tipSeen,markTips} from "./Tips";
import {CASTLE_POINTS_PER_WIN,CASTLE_DOUBLES_POINTS_PER_WIN} from "../shared/frontier-expansion.js";
import "./frontier-guide.css";

const team = "Choose three Pokémon in Singles, or four in Doubles (the first two lead). Battle at Lv. 50. No duplicate species or held items, and no Bag items.";
const entry = "The first ordinary run in this facility each day is free; another costs one expedition ticket. Ranked Season rules are shown separately.";
const GUIDE = {
 tower:{name:"Battle Tower",rows:[
 ["collection","Build a team",team],
 ["battle","Keep your streak","Fight seven trainers per round. Your team is restored between battles. One defeat ends the streak."],
 ["star","Earn Battle Points","Earn 1 BP per win and 5 bonus BP for finishing a round, subject to the daily Frontier cap. Defeat Anabel at wins 35 and 70 for Silver and Gold Symbols."],
 ["clock","Entry & resuming",entry+" Rest between battles to resume the same streak. Retiring ends it."]
 ]},
 factory:{name:"Battle Factory",rows:[
 ["collection","Choose rentals","Choose three of six Lv. 50 rentals in Singles, or four in Doubles (the first two lead). Your own Collection is not used."],
 ["battle","Swap after each victory","Choose one of your rentals and one of the defeated trainer's Pokémon to swap, or keep your team. Rentals are restored between battles."],
 ["star","Build a streak","Complete seven-battle rounds for BP. Thorton challenges you at wins 21 and 49 for Silver and Gold Symbols. A loss ends the streak."],
 ["clock","Entry & resuming",entry+" Resume a saved rental selection, swap or battle; rentals never enter your Collection."]
 ]},
 hall:{name:"Battle Hall",rows:[
 ["collection","Choose one Pokémon","Enter with one Pokémon at its own level. You keep it for your entire run; Bag items are unavailable."],
 ["battle","Choose a type","Choose which of the 17 types to face before each battle. Victories raise that type's rank up to 10; challengers get stronger as you advance."],
 ["star","Earn Battle Points","Earn BP after every ten wins, subject to the daily Frontier cap. Argenta awaits at wins 50 and 170 for Silver and Gold Symbols."],
 ["clock","Entry & resuming",entry+" Rest or resume the streak; one defeat ends it."]
 ]},
 castle:{name:"Battle Castle",rows:[
 ["collection","Set your lineup",team],
 ["shield","Manage your team","HP, PP and status carry between battles. Choose healthy leads before each fight; supplies from your normal Bag cannot be used."],
 ["bag","Spend Castle Points",`Earn ${CASTLE_POINTS_PER_WIN} Castle Points per Singles win or ${CASTLE_DOUBLES_POINTS_PER_WIN} per Doubles win. At the desk, spend 6 to heal or revive, 4 to restore PP, 3 to scout, or 4 to borrow a Sitrus Berry for the next battle.`],
 ["star","Build a streak","Seven battles per round; BP for wins and completed rounds. Darach awaits at wins 21 and 49 for Silver and Gold Symbols. "+entry]
 ]},
 "tournament-solo":{name:"World Tournament",rows:[
 ["star","Qualify for Worlds","Win the four regional cups in the same battle format to qualify for the World Championship."],
 ["collection","Choose your team","In Singles choose three different Pokémon; in Doubles choose four (the first two lead). Pokémon battle at Lv. 50, held items must be unique, the Bag is unavailable and your team heals between matches."],
 ["battle","World Championship preview","In competitive Worlds, register six different Pokémon with unique held items. Before each match, see the opponent’s six, then pick your three or four. Their lineup is locked and remains hidden until battle."],
 ["shield","Win the cup","Each win moves you to the next round; a loss eliminates you. Competitive trainers bring stronger sets and smarter switches in later rounds. First clears award titles and ribbons or a Hall of Fame entry; repeat clears can earn BP under the daily cap."]
 ]},
 "tournament-friends":{name:"Friends bracket",rows:[
 ["friends","Invite friends","Invite one to three friends to a private four-trainer bracket. CPU trainers fill empty seats."],
 ["collection","Lock your team","Choose three different Pokémon in Singles or four in Doubles (first two lead). Pokémon battle at Lv. 50, held items must be unique, the Bag is unavailable, and teams heal between matches."],
 ["battle","Advance through the bracket","Win a semifinal to advance to the final. Results are recorded; no BP is awarded."]
 ]},
 arcade:{name:"Battle Arcade",rows:[
 ["collection","Set your lineup",team],
 ["battle","Stop the board","Before each fight, stop the moving marker to determine the starting condition: neutral, rain, sun, sand or hail. The effect applies to both sides."],
 ["shield","Choose your leads","After the condition is set, choose your lead Pokémon. Your team is restored between battles; one defeat ends the streak."],
 ["star","Build a streak","Seven battles per round; BP for wins and completed rounds. Dahlia awaits at wins 21 and 49 for Silver and Gold Symbols. "+entry]
 ]}
};
export const frontierGuideKey=(facility,account)=>"frontier-how-to.v1:"+facility+":"+String(account?.trainerId||((account?.guest?"guest:":account?.simulated?"simulated:":"trainer:")+(account?.name||"local")));
export const frontierGuideSeen=(facility,account)=>tipSeen(frontierGuideKey(facility,account));
export const readFrontierGuide=(facility,account)=>markTips(frontierGuideKey(facility,account));

export function FrontierGuide({facility,first=false,onClose,onContinue,origin=null,underlay=null}){
 const closeRef=useRef(null);
 // Manual help is a temporary replacement, not a second translucent sheet.
 // Keep the setup DOM (and selected Pokémon, drafts and scroll) mounted but
 // inaccessible and invisible until help closes. The effect runs before paint.
 useLayoutEffect(()=>{
  closeRef.current?.focus({preventScroll:true});
  if(!underlay)return;
  const previousInert=underlay.inert,previousHidden=underlay.getAttribute("aria-hidden");
  underlay.inert=true;underlay.setAttribute("aria-hidden","true");underlay.dataset.frontierGuideUnderlay="true";
  return ()=>{
   delete underlay.dataset.frontierGuideUnderlay;underlay.inert=previousInert;
   if(previousHidden===null)underlay.removeAttribute("aria-hidden");else underlay.setAttribute("aria-hidden",previousHidden);
   if(origin?.isConnected&&!origin.disabled)origin.focus({preventScroll:true});
  };
 },[underlay,origin]);
 const info=GUIDE[facility];if(!info)return null;
 return createPortal(<div className="catch-summary-backdrop frontier-guide-backdrop" data-frontier-entry-surface="true" data-gesture-lock onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
  <section className="panel catch-summary frontier-guide" role="dialog" aria-modal="true" aria-label={"How to play "+info.name} data-popup-layout="framed" data-refreshed-arrival="local">
   <header className="catch-summary-heading frontier-guide-header"><div><h2>{info.name}</h2><small>How to play</small></div><button ref={closeRef} type="button" className="icon-button" aria-label="Close guide" onClick={onClose}><Icon name="close"/></button></header>
   <div className="frontier-guide-scroll">{info.rows.map(([icon,title,copy])=><div className="frontier-guide-row" key={title}><span><Icon name={icon} size={22}/></span><div><strong>{title}</strong><p>{copy}</p></div></div>)}</div>
   <footer className="frontier-guide-footer"><button type="button" className="btn primary" onClick={onContinue}>{first?"Continue":"Done"}</button></footer>
  </section>
 </div>,document.body);
}
export function FrontierGuideButton({facility,account,busy=false,pageUnderlay=false}){
 const [visible,setVisible]=useState(null);const info=GUIDE[facility];if(!info)return null;
 return <><button type="button" className="icon-button frontier-guide-button" disabled={busy} aria-label={"How to play "+info.name} onClick={e=>setVisible({origin:e.currentTarget,underlay:e.currentTarget.closest(".catch-summary-backdrop")||(pageUnderlay?e.currentTarget.closest(".tournament-page"):null)})}><Icon name="info" size={20}/></button>{visible&&<FrontierGuide facility={facility} origin={visible.origin} underlay={visible.underlay} onClose={()=>setVisible(null)} onContinue={()=>{readFrontierGuide(facility,account);setVisible(null)}}/>}</>;
}
export function useFrontierGuide(account){
 const [pending,setPending]=useState(null);
 const request=(facility,resuming,continuation)=>{
  if(resuming||frontierGuideSeen(facility,account))return continuation();
  setPending({facility,continuation});
 };
 const modal=pending&&<FrontierGuide facility={pending.facility} first onClose={()=>setPending(null)} onContinue={()=>{const proceed=pending.continuation;readFrontierGuide(pending.facility,account);setPending(null);proceed();}}/>;
 return {request,modal};
}
