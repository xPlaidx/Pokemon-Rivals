import fs from "node:fs";
export async function auditPyramidSpacing(page,key){
 if(!process.env.PYRAMID_SPACING_QA)return;
 await page.waitForTimeout(100);
 const result=await page.evaluate(()=>{
  const visible=e=>{if(!e.getClientRects().length)return false;for(let p=e;p;p=p.parentElement){const s=getComputedStyle(p);if(s.visibility==="hidden"||s.display==="none")return false;}return true;};
  const roots=[...document.querySelectorAll('dialog[open].pyramid-full-map-dialog,[role="dialog"]:is(.pyramid-mastery-dialog,.pyramid-entry-redesign,.pyramid-reward-picker,.pyramid-mon-details,.pyramid-replace-sheet,.pyramid-skip-modal)')].filter(visible);
  const root=roots.at(-1)||document.querySelector('.pyramid-summary-flat')||document.querySelector('.pyramid-page');
  if(!root)return null;
  // Avery explicitly requested keeping the existing team-selection layout.
  // It has intentional connected select/rank and overlay remove surfaces.
  if(root.matches(".pyramid-collection-picker,.pyramid-replace-sheet"))return null;
  const desc=e=>e.getAttribute('aria-label')||e.textContent.trim().replace(/\s+/g,' ').slice(0,70)||e.className;
  const rect=e=>e.getBoundingClientRect();
  const fullyVisible=e=>{const r=rect(e);if(r.width<1||r.height<1||r.top<0||r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1)return false;
   for(let p=e.parentElement;p;p=p.parentElement){const s=getComputedStyle(p),b=rect(p);if(/auto|scroll|hidden|clip/.test(s.overflowY)&&(r.top<b.top-1||r.bottom>b.bottom+1))return false;if(/auto|scroll|hidden|clip/.test(s.overflowX)&&(r.left<b.left-1||r.right>b.right+1))return false;}for(const [x,y] of [[r.left+r.width/2,r.top+2],[r.left+r.width/2,r.bottom-2],[r.left+2,r.top+r.height/2],[r.right-2,r.top+r.height/2]]){const hit=document.elementFromPoint(x,y);if(hit&&!e.contains(hit))return false;}return true;};
  const controls=[...root.querySelectorAll('button,select,summary,[role="tab"]')].filter(e=>visible(e)&&fullyVisible(e));
  const nearby=[];
  for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){
   const a=controls[i],b=controls[j];if(a.contains(b)||b.contains(a))continue;
   const r=rect(a),s=rect(b),x=Math.min(r.right,s.right)-Math.max(r.left,s.left),y=Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top);
   if((x>3&&y>-4)||(y>3&&x>-4))nearby.push({first:desc(a),second:desc(b),x:Math.round(x*10)/10,y:Math.round(y*10)/10});
  }
  const boundaries=[];
  for(const e of controls){
   const panel=e.parentElement?.closest('.pyramid-summary-flat .pyramid-recruit-result,.pyramid-direct-slot,.pyramid-build-card:not(.pyramid-browse-card),.pyramid-team-member,.panel,.pyramid-full-map-dialog');
   if(!panel||panel===e||!root.contains(panel)&&panel!==root)continue;
   const r=rect(e),s=rect(panel);const gaps=[r.left-s.left,s.right-r.right,r.top-s.top,s.bottom-r.bottom];
   if(Math.min(...gaps)<3)boundaries.push({control:desc(e),panel:panel.className,gaps:gaps.map(n=>Math.round(n*10)/10)});
  }
  for(const heading of root.querySelectorAll('.pyramid-dialog-heading,.catch-summary-heading')){
   const r=rect(heading);for(const e of heading.querySelectorAll('button'))if(fullyVisible(e)&&r.bottom-rect(e).bottom<5)boundaries.push({control:desc(e),panel:"heading divider",gap:Math.round((r.bottom-rect(e).bottom)*10)/10});
  }
  return {viewport:[innerWidth,innerHeight],root:root.className,controls:controls.length,nearby,boundaries};
 });
 if(result){
   fs.appendFileSync(process.env.PYRAMID_SPACING_QA,JSON.stringify({key,...result})+"\n");
   if(result.nearby.length||result.boundaries.length)throw Error("Pyramid controls touch at "+key+": "+JSON.stringify({nearby:result.nearby,boundaries:result.boundaries}));
 }
}
