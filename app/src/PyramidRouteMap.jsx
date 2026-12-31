import React,{useEffect,useMemo,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Icon} from "./art";
import {pyramidBallCount} from "../shared/battle-pyramid.js";
const relevant={
 wild:["hunterCrest","apricornCharm","captureSeal","smokeTag","nestSigil","ballScrip"],
 trainer:["tacticianSeal","fieldScholar","ironRation"],elite:["bulwarkBadge","oakJournal","sunBadge"],
 champion:["championWard","ppCharm"],event:["ancientMap","shrinePurse"],
 supply:["merchantToken","bargainTicket","stockLedger","safePassage","traderBadge"],
 recovery:["restStone","campfireToken","etherRing"]
};
function RoomIntel({run,kind}){
 const bag=run.supplies||{},combat=["wild","trainer","elite","guardian","champion"].includes(kind);
 const bonus=(run.relics||[]).filter(r=>relevant[kind]?.includes(r.id.slice(6))&&!(r.id==="relic-campfireToken"&&(run.relicUses?.campfireClimb||run.relicUses?.campfireAct===run.act)));
 const balls=pyramidBallCount(run);
 if(!combat&&!bonus.length)return null;
 return <div className="pyr-intel">
  
  {combat&&<span>In bag: {kind==="wild"?balls+(balls===1?" ball":" balls"):[bag.potion,bag.superpotion,bag.hyperpotion,bag.maxpotion].reduce((n,v)=>n+(v||0),0)+" potions"} · {(bag.revive||0)+(bag.maxrevive||0)} revives</span>}
  {kind==="wild"&&!balls&&<strong>No balls in your bag</strong>}
  {bonus.length>0&&<strong>{bonus.map(r=>r.label).join(" · ")}</strong>}
 </div>;
}

const visuals={
 wild:{label:"Wild",icon:"ball",tone:"purple"},
 trainer:{label:"Trainer",icon:"battle",tone:"red"},
 elite:{label:"Elite",icon:"shield",tone:"gold"},
 supply:{label:"Shop",icon:"bag",tone:"green"},
 recovery:{label:"Recovery",icon:"heart",tone:"green"},
 daycare:{label:"Day Care",icon:"home",tone:"green"},
 event:{label:"Unknown",icon:"help",tone:"purple"},
 guardian:{label:"Guardian",icon:"shield",tone:"gold"},
 champion:{label:"Champion",icon:"star",tone:"gold"},
};
const POS_H=68,VIEW_W=300,GUTTER=36;
const rowOf=n=>Number.isFinite(n.row)?n.row:Number.isFinite(n.layer)?n.layer:Number(n.floor)||1;
const colOf=n=>Number.isFinite(n.column)?n.column:Number.isFinite(n.col)?n.col:0;

function graphOf(run,choices=run.nodes||[]){
 const graph=run.map||run.pathMap;
 if(!graph)return null;
 const nodes=Array.isArray(graph.nodes)?graph.nodes:(graph.rows||[]).flatMap((row,i)=>(row.nodes||[]).map((n,j)=>({...row,...n,row:n.row??row.row??i,column:n.column??j})));
 if(!nodes.length)return null;
 const ids=new Set(nodes.map(n=>n.id));
 const current=new Set(choices.map(n=>n.id));
 const visited=new Set((graph.visited||graph.visitedIds||[]).map(n=>typeof n==="string"?n:n.id));
 const edges=(graph.edges||graph.links||nodes.flatMap(n=>(n.nextIds||n.next||[]).map(id=>({from:n.id,to:id})))).map(e=>Array.isArray(e)?{from:e[0],to:e[1]}:e).filter(e=>ids.has(e.from)&&ids.has(e.to));
 const rows=[...new Set(nodes.map(rowOf))].sort((a,b)=>a-b).map(id=>({id,nodes:nodes.filter(n=>rowOf(n)===id).sort((a,b)=>colOf(a)-colOf(b))}));
 const allCols=nodes.map(colOf),minCol=Math.min(...allCols),maxCol=Math.max(...allCols),cols=Math.max(1,graph.columns||maxCol-minCol+1);
 const idx=rows.findIndex(row=>row.nodes.some(n=>current.has(n.id)));
 const floorIndex=rows.findIndex(row=>row.nodes.some(n=>n.floor===run.floor));
 const currentIndex=Math.max(0,idx<0?floorIndex:idx);
 const reachable=new Set(current);
 let changed=true;while(changed){changed=false;for(const e of edges)if(reachable.has(e.from)&&!reachable.has(e.to)){reachable.add(e.to);changed=true;}}
 return {nodes,rows,edges,cols,minCol,current,visited,currentIndex,reachable};
}
function nodeTone(n){return visuals[n.kind]||visuals.event;}
function layerLabel(row,run){
 const n=row.nodes[0];return n?.floor!=null?"F"+n.floor+(n.room!=null&&run.map?.roomLayers?"·"+n.room:""):""+(row.id+1);
}
function PathNode({node,current,visited,reachable,busy,onSelect,selected,next,past,readOnly}){
 const art=nodeTone(node),status=current?"available":visited?"completed":reachable?"ahead":"unreachable";
 const label=node.label||art.label;
 const content=<><span className="pyramid-graph-node-icon">{node.kind==="event"?<b>?</b>:<Icon name={art.icon} size={22}/>}</span><span className="pyramid-graph-node-name">{art.label}</span>{visited&&<span className="pyramid-graph-check"><Icon name="check" size={12}/></span>}</>;
 const attrs={"data-node-id":node.id,"data-status":status,"data-tone":art.tone,"data-selected":selected,"data-next":next,"data-past":past};
 const description=label+(current?(selected?", selected current path":", available current path"):visited?", cleared":next?", next floor destination":past?", previous floor, not taken":reachable?", upcoming":", unreachable");
 return current&&!readOnly?<button type="button" className="pyramid-graph-node" {...attrs} disabled={busy} aria-label={label+(node.description?", "+node.description:"")} aria-pressed={selected} onClick={()=>onSelect(node.id)}>{content}</button>:<span className="pyramid-graph-node" role="img" {...attrs} title={description} aria-label={description}>{content}</span>;
}
function MapLegend(){
 return <div className="pyramid-graph-key" aria-label="Map legend"><span><i className="done"/>Past</span><span><i className="current"/>Current</span><span><i className="next"/>Next · selected path</span><span><i/>Other</span></div>;
}
function RouteGraph({run,graph,selected,next,busy,onSelect,full=false,currentRow,advancing=false,readOnly=false}){
 const {rows,edges,cols,minCol,current,visited,reachable,currentIndex}=graph;
 const from=full?0:Math.max(0,currentIndex-1),to=full?rows.length:Math.min(rows.length,currentIndex+2);
 const shown=rows.slice(from,to),indices=new Map(shown.map((r,i)=>[r.id,i]));
 const byId=new Map(shown.flatMap(r=>r.nodes.map(n=>[n.id,n])));
 const cx=n=>GUTTER+(colOf(n)-minCol+.5)*(VIEW_W-GUTTER)/cols;
 const cy=n=>indices.get(rowOf(n))*POS_H+POS_H/2;
 const lines=edges.filter(e=>byId.has(e.from)&&byId.has(e.to));
 return <div className="pyramid-graph" style={{"--graph-cols":cols,"--graph-h":shown.length*POS_H+"px"}}>
  <svg className="pyramid-graph-lines" viewBox={`0 0 ${VIEW_W} ${shown.length*POS_H}`} preserveAspectRatio="none" aria-hidden="true">{lines.map(e=>{
   const a=byId.get(e.from),b=byId.get(e.to),x=cx(a),y=cy(a),x2=cx(b),y2=cy(b),mid=(y+y2)/2;
   const done=visited.has(e.from)&&visited.has(e.to),highlight=e.from===selected?.id;
   return <path key={e.from+"-"+e.to} data-line={highlight?"selected":done?"done":"muted"} data-from={e.from} data-to={e.to} d={`M${x},${y} C${x},${mid} ${x2},${mid} ${x2},${y2}`}/>;
  })}</svg>
  {shown.map((row,i)=>{
   const relative=from+i-currentIndex,state=relative<0?"past":relative===0?"current":relative===1?"next":"future";
   return <div key={row.id} className="pyramid-graph-row" ref={relative===0?currentRow:null} data-current={relative===0} data-floor-state={state} style={{"--graph-row":i+1}}>
    <span className="pyramid-graph-layer"><b>{layerLabel(row,run)}</b>{state!=="future"&&<small>{advancing?(state==="past"?"Cleared":state==="current"?"Next":"Ahead"):(state==="past"?"Past":state==="current"?"Now":"Next")}</small>}</span>
    {Array.from({length:cols},(_,col)=>{const n=row.nodes.find(n=>colOf(n)-minCol===col);return <div key={col} className="pyramid-graph-cell">{n&&<PathNode node={n} current={current.has(n.id)} visited={visited.has(n.id)} reachable={reachable.has(n.id)} busy={busy} onSelect={onSelect} selected={selected?.id===n.id} next={next.has(n.id)} past={relative<0} readOnly={full||readOnly}/>}</div>})}
   </div>;
  })}
 </div>;
}
function FullActMap({run,graph,selected,next,onClose,advancing=false}){
 const dialog=useRef(null),scroller=useRef(null),row=useRef(null);
 const act=run.act||Math.ceil((run.floor||1)/10),label="Act "+(["I","II","III"][act-1]||act)+" map";
 useEffect(()=>{
  const el=dialog.current,box=scroller.current,target=row.current;
  el.showModal();
  if(target&&box)box.scrollTop=Math.max(0,target.getBoundingClientRect().top-box.getBoundingClientRect().top-(box.clientHeight-target.clientHeight)/2);
  return ()=>{if(el.open)el.close();};
 },[]);
 return createPortal(<dialog ref={dialog} className="panel pyramid-full-map-dialog" aria-label={label} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget){const b=e.currentTarget.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)onClose();}}}>
  <header className="pyramid-full-map-head"><div><h2>{label}</h2><p className="pyramid-floor-inline"><Icon name="stairs" size={13} data-floor-glyph="true"/> Floor {advancing?run.floor+1:run.floor} · View-only route</p></div><button type="button" className="btn ghost" aria-label="Close full Act map" onClick={onClose}><Icon name="close" size={21}/></button></header>
  <MapLegend/>
  <div ref={scroller} className="pyramid-full-map-scroll" aria-label="Full Act connected paths"><RouteGraph run={run} graph={graph} selected={selected} next={next} full currentRow={row} advancing={advancing}/></div>
  <button className="btn secondary pyramid-full-map-done" type="button" onClick={onClose}>Done</button>
 </dialog>,document.body);
}
/** Route graph previews only the node categories that the server published.
 * The server's current run.nodes allow-list alone can start a room. */
export default function PyramidRouteMap({run,busy,battleBlocked=false,onChoose,nextChoices,readOnly=false,actionBlocked=false,skipChoices=false}){
 const advancing=Array.isArray(nextChoices)&&nextChoices.length>0;
 const choices=advancing?nextChoices:readOnly?[]:run.nodes||[];
 const graph=useMemo(()=>graphOf(run,choices),[run.map,run.pathMap,run.floor,choices]);
 const [expanded,setExpanded]=useState(false),[selectedId,setSelectedId]=useState(null),openButton=useRef(null);
 if(!graph)return null;
 const selected=choices.find(n=>n.id===selectedId)||choices[0];
 const next=new Set(graph.edges.filter(e=>e.from===selected?.id).map(e=>e.to));
 const needsLineup=!!selected&&battleBlocked&&(advancing||!["supply","event","recovery","daycare"].includes(selected.kind));
 function closeMap(){setExpanded(false);requestAnimationFrame(()=>openButton.current?.focus({preventScroll:true}));}
 return <section className="panel pyramid-route pyramid-connected-map" aria-label={readOnly?"Expedition route map":"Choose your next room"} data-advance-mode={advancing||undefined}>
  <header className="pyramid-panel-heading"><h2>{readOnly?"Act map":advancing?"Choose next floor":"Choose your path"}</h2><button ref={openButton} type="button" className="btn ghost pyramid-map-expand" aria-haspopup="dialog" aria-expanded={expanded} onClick={()=>setExpanded(true)}>Full Act map<Icon name="chevron" size={15}/></button></header>
  <div className="pyramid-graph-scroll" aria-label="Connected expedition paths">
   <RouteGraph run={run} graph={graph} selected={selected} next={next} busy={busy} onSelect={setSelectedId} advancing={advancing} readOnly={readOnly}/>
  </div>
  {selected&&!readOnly&&<div className="pyramid-path-preview"><div className="pyramid-path-selected"><Icon name={nodeTone(selected).icon} size={20}/><div><strong>{selected.label}</strong><small>{selected.description}</small></div></div>
  <RoomIntel run={run} kind={selected.kind}/>
  <>{needsLineup&&<small className="pyramid-lineup-needed" role="status">Choose healthy active battlers below before entering battle.</small>}</><button className="btn primary" type="button" disabled={busy||needsLineup||actionBlocked} onClick={()=>onChoose(selected.id)}>{advancing?<><Icon name="stairs" size={17} data-floor-glyph="true"/>Ascend to Floor {run.floor+1}{skipChoices?" · Skip choices":""}</>:<>Enter {selected.label}</>}<Icon name="chevron" size={17}/></button></div>}
  {expanded&&<FullActMap run={run} graph={graph} selected={selected} next={next} onClose={closeMap} advancing={advancing}/>}
 </section>;
}
