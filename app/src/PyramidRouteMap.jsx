import React,{useEffect,useMemo,useRef,useState} from "react";
import {Icon} from "./art";

const visuals={
 wild:{label:"Wild",icon:"ball",tone:"purple"},
 trainer:{label:"Trainer",icon:"battle",tone:"red"},
 elite:{label:"Elite",icon:"shield",tone:"gold"},
 supply:{label:"Shop",icon:"bag",tone:"green"},
 recovery:{label:"Recovery",icon:"heart",tone:"green"},
 event:{label:"Unknown",icon:"help",tone:"purple"},
 guardian:{label:"Guardian",icon:"shield",tone:"gold"},
 champion:{label:"Champion",icon:"star",tone:"gold"},
};
const POS_H=68,VIEW_W=300,GUTTER=36;
const rowOf=n=>Number.isFinite(n.row)?n.row:Number.isFinite(n.layer)?n.layer:Number(n.floor)||1;
const colOf=n=>Number.isFinite(n.column)?n.column:Number.isFinite(n.col)?n.col:0;

function graphOf(run){
 const graph=run.map||run.pathMap;
 if(!graph)return null;
 const nodes=Array.isArray(graph.nodes)?graph.nodes:(graph.rows||[]).flatMap((row,i)=>(row.nodes||[]).map((n,j)=>({...row,...n,row:n.row??row.row??i,column:n.column??j})));
 if(!nodes.length)return null;
 const ids=new Set(nodes.map(n=>n.id));
 const current=new Set((run.nodes||[]).map(n=>n.id));
 const visited=new Set((graph.visited||graph.visitedIds||[]).map(n=>typeof n==="string"?n:n.id));
 const edges=(graph.edges||graph.links||nodes.flatMap(n=>(n.nextIds||n.next||[]).map(id=>({from:n.id,to:id})))).map(e=>Array.isArray(e)?{from:e[0],to:e[1]}:e).filter(e=>ids.has(e.from)&&ids.has(e.to));
 const rows=[...new Set(nodes.map(rowOf))].sort((a,b)=>a-b).map(id=>({id,nodes:nodes.filter(n=>rowOf(n)===id).sort((a,b)=>colOf(a)-colOf(b))}));
 const allCols=nodes.map(colOf),minCol=Math.min(...allCols),maxCol=Math.max(...allCols),cols=Math.max(1,graph.columns||maxCol-minCol+1);
 const idx=rows.findIndex(row=>row.nodes.some(n=>current.has(n.id)));
 const currentIndex=Math.max(0,idx);
 const reachable=new Set(current);
 let changed=true;while(changed){changed=false;for(const e of edges)if(reachable.has(e.from)&&!reachable.has(e.to)){reachable.add(e.to);changed=true;}}
 return {nodes,rows,edges,cols,minCol,current,visited,currentIndex,reachable};
}
function nodeTone(n){return visuals[n.kind]||visuals.event;}
function layerLabel(row,run){
 const n=row.nodes[0];return n?.floor!=null?"F"+n.floor+(n.room!=null&&run.map?.roomLayers?"·"+n.room:""):""+(row.id+1);
}
function PathNode({node,current,visited,reachable,busy,onSelect,selected,next}){
 const art=nodeTone(node),status=current?"available":visited?"completed":reachable?"ahead":"unreachable";
 const label=node.label||art.label;
 const content=<><span className="pyramid-graph-node-icon">{node.kind==="event"?<b>?</b>:<Icon name={art.icon} size={22}/>}</span><span className="pyramid-graph-node-name">{art.label}</span>{visited&&<span className="pyramid-graph-check"><Icon name="check" size={12}/></span>}</>;
 return current?<button type="button" className="pyramid-graph-node" data-node-id={node.id} data-status={status} data-tone={art.tone} disabled={busy} aria-label={label+(node.description?", "+node.description:"")} aria-pressed={selected} data-selected={selected} onClick={()=>onSelect(node.id)}>{content}</button>:<span className="pyramid-graph-node" role="img" data-node-id={node.id} data-status={status} data-next={next} data-tone={art.tone} title={label+" · "+status} aria-label={label+", "+status}>{content}</span>;
}
/** Route graph previews only the node categories that the server published.
 * The server's current run.nodes allow-list alone can start a room. */
export default function PyramidRouteMap({run,busy,onChoose}){
 const graph=useMemo(()=>graphOf(run),[run.map,run.pathMap,run.nodes]);
 const [expanded,setExpanded]=useState(false),[selectedId,setSelectedId]=useState(null),scroller=useRef(null),currentRow=useRef(null);
 useEffect(()=>{if(expanded&&currentRow.current&&scroller.current){const row=currentRow.current,box=scroller.current;box.scrollTop=Math.max(0,row.offsetTop-(box.clientHeight-row.clientHeight)/2);}},[expanded]);
 if(!graph)return null;
 const {rows,edges,cols,minCol,current,visited,reachable,currentIndex}=graph;
 const from=expanded?0:Math.max(0,currentIndex-1),to=expanded?rows.length:Math.min(rows.length,currentIndex+2);
 const shown=rows.slice(from,to);
 const indices=new Map(shown.map((r,i)=>[r.id,i]));
 const byId=new Map(shown.flatMap(r=>r.nodes.map(n=>[n.id,n])));
 const cx=n=>GUTTER+(colOf(n)-minCol+.5)*(VIEW_W-GUTTER)/cols;
 const cy=n=>indices.get(rowOf(n))*POS_H+POS_H/2;
 const lines=edges.filter(e=>byId.has(e.from)&&byId.has(e.to));
 const choices=run.nodes||[],selected=choices.find(n=>n.id===selectedId)||choices[0];
 const next=new Set(edges.filter(e=>e.from===selected?.id).map(e=>e.to));
 const destinations=graph.nodes.filter(n=>next.has(n.id)).sort((a,b)=>colOf(a)-colOf(b));
 const destinationLabel=n=>{const same=destinations.filter(v=>v.kind===n.kind).length>1;return (same?["Left ","Middle ","Right "][colOf(n)]||"":"")+nodeTone(n).label;};
 return <section className="panel pyramid-route pyramid-connected-map" aria-label="Choose your next room">
  <header className="pyramid-panel-heading"><h2>Choose your path</h2><button type="button" className="btn ghost pyramid-map-expand" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?"Compact map":"Full Act map"}<Icon name={expanded?"down":"chevron"} size={15}/></button></header>
  <div className="pyramid-graph-key" aria-label="Map legend"><span><i className="done"/>Cleared</span><span><i className="current"/>Selected path</span><span><i/>Other paths</span></div>
  <div ref={scroller} className={"pyramid-graph-scroll"+(expanded?" is-expanded":"")} aria-label="Connected expedition paths">
   <div className="pyramid-graph" style={{"--graph-cols":cols,"--graph-h":shown.length*POS_H+"px"}}>
    <svg className="pyramid-graph-lines" viewBox={`0 0 ${VIEW_W} ${shown.length*POS_H}`} preserveAspectRatio="none" aria-hidden="true">{lines.map(e=>{
     const a=byId.get(e.from),b=byId.get(e.to),x=cx(a),y=cy(a),x2=cx(b),y2=cy(b),mid=(y+y2)/2;
     const done=visited.has(e.from)&&visited.has(e.to),highlight=e.from===selected?.id;
     return <path key={e.from+"-"+e.to} data-line={highlight?"selected":done?"done":"muted"} data-from={e.from} data-to={e.to} d={`M${x},${y} C${x},${mid} ${x2},${mid} ${x2},${y2}`}/>;
    })}</svg>
    {shown.map((row,i)=><div key={row.id} className="pyramid-graph-row" ref={from+i===currentIndex?currentRow:null} data-current={from+i===currentIndex} style={{"--graph-row":i+1}}>
     <span className="pyramid-graph-layer">{layerLabel(row,run)}</span>
     {Array.from({length:cols},(_,col)=>{const n=row.nodes.find(n=>colOf(n)-minCol===col);return <div key={col} className="pyramid-graph-cell">{n&&<PathNode node={n} current={current.has(n.id)} visited={visited.has(n.id)} reachable={reachable.has(n.id)} busy={busy} onSelect={setSelectedId} selected={selected?.id===n.id} next={next.has(n.id)}/>}</div>})}
    </div>)}
   </div>
  </div>
  {selected&&<div className="pyramid-path-preview"><div className="pyramid-path-selected"><Icon name={nodeTone(selected).icon} size={20}/><div><strong>{selected.label}</strong><small>{selected.description}</small></div></div>
  {destinations.length>0&&<div className="pyramid-path-destinations"><small>Next floor from here</small><div>{destinations.map(n=><span key={n.id} data-destination={n.id}><Icon name={nodeTone(n).icon} size={16}/>{destinationLabel(n)}</span>)}</div></div>}
  <button className="btn primary" type="button" disabled={busy} onClick={()=>onChoose(selected.id)}>Enter {selected.label}<Icon name="chevron" size={17}/></button></div>}

 </section>;
}
