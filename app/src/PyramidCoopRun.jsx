import React,{useEffect,useState} from "react";
import {Icon} from "./art";
import {pyramidLineupReady,pyramidNextFloorNodes,pyramidRoster} from "../shared/battle-pyramid.js";
import {FloorHero,BoonSelect,CurrentRelicsButton,PyramidTeam,RosterPicker,MonDetails,Bag,PriorityDayCare,Reward,ReserveChoice,needsReserveChoice,pendingRecruit,pendingRelic,PyramidRecruit,RelicOffers,ActiveBoons,RelicStrip,PayoutStrip,itemLabel,itemSprite,growthActionPending,SavedPyramidCapture,PyramidBattleResult,ReopenShop,priorityRoomKind} from "./BattlePyramid";
import PyramidRouteMap from "./PyramidRouteMap";
import PyramidRewardDraft,{pendingDraft} from "./PyramidRewardDraft";
import PyramidEvolutionMoves,{pendingEvolutionMoves} from "./PyramidEvolutionMoves";
import PyramidExpeditionLog from "./PyramidExpeditionLog";

export default function PyramidCoopRun({room,account,busy,error,onPersonal,onBoon,onRoute,onReady,summary,trainerCards}){
 const run=room.personalRun,me=account.name,self=room.rosters.find(r=>r.name===me),ready=!!self?.ready&&room.phase==="reward";
 const [summaryDone,setSummaryDone]=useState(null),[leadId,setLeadId]=useState(null),[target,setTarget]=useState(null),[detail,setDetail]=useState(null),[rosterOpen,setRosterOpen]=useState(false),[shopClosed,setShopClosed]=useState(false);
 useEffect(()=>{setTarget(null);setDetail(null);setRosterOpen(false);setShopClosed(false);},[room.id,room.floor]);
 if(!run)return null;
 const lead=run.team.find(m=>m.id===leadId&&m.hp>0)?.id||run.team.find(m=>m.hp>0)?.id;
 const team=pyramidRoster(run),detailMon=team.find(m=>m.id===detail?.id);
 const choices=run.phase==="reward"?pyramidNextFloorNodes(run):[];
 const mandatory=!!(pendingDraft(run)||pendingRecruit(run)||run.reward?.draftPending||pendingEvolutionMoves(run)||pendingRelic(run)||(run.reward?.daycare&&!run.reward.daycare.claimed&&!run.reward.daycare.skipped));
 const priorityKind=priorityRoomKind(run);
 const lock=busy||ready||!!room.paused?.[me];
 const resourcesLocked=lock||(room.accountMode&&!room.committed);
 const action=(name,extra={})=>onPersonal({action:name,...extra});
 const showDetails=(id,mode="details")=>setDetail({id,mode});
 const proposal=room.proposals?.[room.partner],ownProposal=room.proposals?.[me],node=[...(run.nodes||[]),...choices].find(n=>n.id===proposal);
 const useSummary=summary&&run.reward?.summary&&summaryDone!==room.floor&&!ready;
 return <div className="pyramid-page coop-shared-run" data-coop-phase={room.phase}>
   {useSummary?<SavedPyramidCapture player={account} run={run}>{playing=><PyramidBattleResult run={run} busy={lock||playing} error={error} onAction={action} onDone={()=>setSummaryDone(room.floor)}/>}</SavedPyramidCapture>:<>
   <FloorHero run={run}/>
   <PayoutStrip run={run}/>
   {trainerCards}
   {room.phase==="setup"&&run.phase==="boon"&&<BoonSelect key={run.act} run={run} busy={lock} onAction={(_,extra)=>onBoon(extra.boonId)}/>}
   {room.phase==="setup"&&run.phase==="route"&&<p role="status" className="muted small">Waiting for {room.partner} to choose a boon.</p>}
   {room.phase==="reward"&&!ready&&<>
      {pendingRecruit(run)&&<PyramidRecruit run={run} busy={lock} onAction={action}/>}
      {pendingDraft(run)&&<section className="panel pyramid-event"><PyramidRewardDraft run={run} busy={lock} onAction={action} itemLabel={itemLabel} itemSprite={itemSprite}/></section>}
      {!run.reward?.draftPending&&!pendingDraft(run)&&<>
      {pendingEvolutionMoves(run)&&<section className="panel pyramid-event"><PyramidEvolutionMoves run={run} busy={lock} onAction={action}/></section>}
      {pendingRelic(run)&&<section className="panel pyramid-event"><RelicOffers run={run} busy={lock} onAction={action}/></section>}
      {run.reward?.daycare&&<PriorityDayCare run={run} busy={lock} onAction={action}/>}
      {growthActionPending(run)&&<Reward run={run} busy={lock} onAction={action} priority/>}
      {needsReserveChoice(run)&&<section className="panel pyramid-event"><ReserveChoice run={run} busy={lock} onAction={action}/></section>}
      {(!priorityKind||!shopClosed)&&<Reward run={run} busy={lock} onAction={action} onShopDone={priorityKind==="supply"?()=>setShopClosed(true):undefined} onRoomDone={priorityKind&&priorityKind!=="supply"?()=>setShopClosed(true):undefined}/>}
      </>}
   </>}
   {node&&<p className="coop-route-consensus" role="status"><Icon name="friends" size={16}/>{room.partner} selected {node.label}{ownProposal===proposal?" · Agreed":""}</p>}
   {room.phase==="route"&&<PyramidRouteMap key={room.floor+":route"} run={run} busy={busy||!!room.paused?.[me]} battleBlocked={!pyramidLineupReady(run)} onChoose={nodeId=>onRoute(nodeId,lead)}/>}
   {room.phase==="reward"&&choices.length>0&&<PyramidRouteMap key={room.floor+":next"} run={run} nextChoices={choices} busy={busy||!!room.paused?.[me]} battleBlocked={!pyramidLineupReady(run)} actionBlocked={mandatory} onChoose={nodeId=>onReady(nodeId,lead)}/>}
   {room.phase==="reward"&&!choices.length&&<>{run.map&&<PyramidRouteMap run={run} busy={busy} readOnly/>}<button type="button" className="btn primary" disabled={lock||mandatory||run.floor<30&&!pyramidLineupReady(run)} onClick={()=>onReady()}><Icon name="stairs" size={17}/>{run.floor===30?"Finish expedition":"Continue to next Act"}</button></>}
   {room.phase==="reward"&&!ready&&priorityKind&&shopClosed&&<ReopenShop run={run} busy={lock} onOpen={()=>setShopClosed(false)}/>}
   {ready&&<p className="coop-route-consensus" role="status"><Icon name="check" size={16}/> Ready · Waiting for {room.partner}</p>}
   {room.phase==="reward"&&run.floor<30&&!pyramidLineupReady(run)&&<p className="muted small" role="status">Revive a Pokémon or select your healthy lineup before continuing.</p>}
   <PyramidTeam run={run} lead={lead} setLead={setLeadId} busy={resourcesLocked} onDetails={showDetails} target={target} onTarget={setTarget} onRoster={()=>setRosterOpen(true)}/>
   <Bag key={room.floor} run={run} busy={resourcesLocked} onAction={action} onDetails={showDetails} target={target} onTarget={setTarget}/>
   <CurrentRelicsButton run={run}/>
   <ActiveBoons run={run}/><RelicStrip run={run}/>
   <PyramidExpeditionLog run={run} itemLabel={itemLabel} itemSprite={itemSprite}/>
   {rosterOpen&&<RosterPicker run={run} busy={lock} onAction={action} onSaved={setLeadId} onClose={()=>setRosterOpen(false)}/>}
   {detailMon&&<MonDetails key={detail.id+":"+detail.mode} mon={detailMon} run={run} busy={lock} onAction={action} onClose={()=>setDetail(null)} initialMode={detail.mode}/>}
   </>}
 </div>;
}
