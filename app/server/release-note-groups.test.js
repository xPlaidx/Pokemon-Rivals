import test from "node:test";
import assert from "node:assert/strict";
import { changelog } from "../src/changelog.js";
import { groupReleaseNotes } from "../src/release-note-groups.js";
const entry=v=>changelog.find(e=>e.version===v);
const groups=v=>groupReleaseNotes(entry(v).items,v);
test("recent Pyramid-only and mixed notes are grouped by feature, not incidental words",()=>{
 assert.deepEqual(groups("5.8.0").map(g=>[g.label,g.notes.length]),[["Battle Pyramid",4],["Battle Frontier",1],["Messages",1],["Friend battles",1]]);
 assert.deepEqual(groups("5.7.4").map(g=>[g.label,g.notes.length]),[["Battle Pyramid",4],["Interface",2],["What’s New",1]]);
 for(const v of ["5.7.3","5.7.2","5.6.8"]) assert.deepEqual(groups(v).map(g=>[g.label,g.notes.length]),[["Battle Pyramid",entry(v).items.length]]);
 assert.deepEqual(groups("5.7.1").map(g=>g.label),["Battle Frontier","Battle Pyramid","Friends & Messages","Battles"]);
 assert.deepEqual(groups("5.7.0").map(g=>[g.label,g.notes.length]),[["Battle Pyramid",6],["Battle Frontier",1],["Friend battles",1],["General improvements",1]]);
 assert.deepEqual(groups("5.6.9").map(g=>[g.label,g.notes.length]),[["Battle Frontier",2],["Battle Pyramid",7]]);
});
test("explicit future release labels group nonadjacent notes while preserving intra-group order",()=>{
 const notes=["Battle Pyramid / Relics: One item.","Messages / Inbox: Fix.","Battle Pyramid / Boons: Another item.","Battle Frontier / Rankings: New friends."];
 const grouped=groupReleaseNotes(notes,"9.0.0");
 assert.deepEqual(grouped.map(g=>g.label),["Battle Pyramid","Messages","Battle Frontier"]);
 assert.deepEqual(grouped[0].notes.map(n=>n.title),["Relics","Boons"]);
 assert.deepEqual(grouped[0].notes.map(n=>n.index),[0,2]);
});
test("every historical note appears exactly once, with unchanged input and no duplicate feature groups",()=>{
 for(const e of changelog){
  const gs=groupReleaseNotes(e.items,e.version), notes=gs.flatMap(g=>g.notes).sort((a,b)=>a.index-b.index);
  assert.deepEqual(notes.map(n=>n.line),e.items,e.version);
  assert.equal(new Set(gs.map(g=>g.label)).size,gs.length,e.version);
 }
});
