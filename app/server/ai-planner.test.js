import test from "node:test";
import assert from "node:assert/strict";
import { defaultPlannerIds, makePlannerPrompt, makeLocalPlannerPrompt, plannerCandidates, reviewPlannerReply, reviewPlannerAlternatives, rosterPlannerIds, scopedPlannerPlayer } from "../shared/ai-planner.js";
import { saveBuildPlan, planTargetVersion, matchingPlanBuild, MAX_BUILDS } from "../shared/builds.js";

const first = {id:"PRIVATE-MON-A",species:"Staryu",nickname:"Secret Nickname",level:29,moveIds:["recover","surf"],learnedMoveIds:["thunderbolt"],heldItem:null};
const second = {id:"PRIVATE-MON-B",species:"Pikachu",level:26,moveIds:["thunderbolt","quickattack"],heldItem:null};
const player = () => ({
  name:"Secret Trainer",email:"private@example.test",money:543210,trainerId:"PRIVATE-TRAINER-ID",
  party: structuredClone([first,second]),teamIds:[first.id],builds:[],buildTeams:[],items: {leftovers:1,masterball:3},
});
const a = {ref:"P1",name:"Water utility",moves:["surf","thunderbolt"],item:null};
const b = {ref:"P2",name:"Fast offense",moves:["thunderbolt","quickattack"],item:null};
const reply = (members = [a,b]) => JSON.stringify({message:"Two complementary roles.",proposal:{name:"Quick pair",members},
  suggestions:[{species:"Scizor",reason:"Steel typing"},{species:"Pikachu",reason:"Already owned"},{species:"Fake species",reason:"invented"}]});
const scan = p => plannerCandidates(p, defaultPlannerIds(p));
const nonce = "12345123451234512345123451234512";

test("AI sees selected aliases and legal moves, not private account, save, or nicknames", () => {
  const p = player();
  const prompt = makePlannerPrompt(p, scan(p), "team", "Suggest a team", true, null, {shareRoster:true});
  for (const privateText of [p.name,p.email,p.money,p.trainerId,first.id,first.nickname,second.id,"masterball"]) {
    assert.ok(!prompt.includes(privateText), privateText);
  }
  for (const expected of ["P1","Staryu","Pikachu","thunderbolt","surf","Suggest a team","alreadyOwnedSpecies"]) assert.ok(prompt.includes(expected));
  assert.ok(!makePlannerPrompt(p, plannerCandidates(p,[first.id]),"build","What works?",false).includes("Pikachu"));
});

test("AI review handles advice-only and separates unowned suggestions from legal previews", () => {
  const p = player(), candidates = scan(p);
  const data = reviewPlannerReply(reply(),p,candidates,"team",true);
  assert.deepEqual(data.suggestions.map(row => row.species),["scizor"]);
  assert.deepEqual(data.save.slots.map(row => row.pokemonId),[first.id,second.id]);
  assert.equal(reviewPlannerReply("Think about speed control.",p,candidates,"team",false).save,null);
  assert.equal(reviewPlannerReply(JSON.stringify({message:"Start with speed control",proposal:null,suggestions:[]}),p,candidates,"team",false).save,null);
  assert.throws(() => reviewPlannerReply('{"message":',p,candidates,"team",false),/couldn’t be read/);
  assert.deepEqual(reviewPlannerReply(reply(),p,candidates,"team",false).suggestions,[]);
});

test("invented, stale, duplicate, and illegal proposals never get a save action", () => {
  const p = player(), candidates = scan(p);
  for (const invalid of [[a,{...b,ref:"P9"}],[a,a],[{...a,moves:["splash"]},b],[{...a,item:"masterball"},b],
    [{...a,item:"leftovers"},{...b,item:"leftovers"}],[{...a,id:"overwrite"},b]]) {
    const data = reviewPlannerReply(reply(invalid),p,candidates,"team",true);
    assert.equal(data.save,null);
    assert.ok(data.warning);
  }
  assert.equal(reviewPlannerReply(reply([a]),p,candidates,"team",false).save,null);
  assert.equal(reviewPlannerReply(reply([a,b]),p,candidates,"build",false).save,null);
  p.party.pop();
  assert.equal(reviewPlannerReply(reply(),p,candidates,"team",false).save,null);
});

test("team save is atomic, idempotent, and preserves the original Pokémon and party", () => {
  const p = player(), baseline = structuredClone(p);
  const { save } = reviewPlannerReply(reply(),p,scan(p),"team",true);
  assert.throws(() => saveBuildPlan(p,{...save,requestId:nonce, slots:[save.slots[0],{...save.slots[1],moves:["splash"]}]}),/currently available/);
  assert.deepEqual(p,baseline);
  assert.throws(() => saveBuildPlan(p,{...save,requestId:"bad"}),/valid save request/);
  saveBuildPlan(p,{...save,requestId:nonce});
  saveBuildPlan(p,{...save,requestId:nonce});
  assert.equal(p.builds.length,2);
  assert.equal(p.buildTeams.length,1);
  assert.deepEqual(p.buildTeams[0].slots.map(slot=>slot.buildId),p.builds.map(build=>build.id));
  assert.deepEqual(p.party,baseline.party);
  assert.deepEqual(p.teamIds,baseline.teamIds);
  assert.deepEqual(p.items,baseline.items);
});

test("reaching the teams cap never leaves behind generated builds", () => {
  const p = player();
  p.buildTeams = Array.from({length:20},(_,id)=>({id}));
  const { save } = reviewPlannerReply(reply(),p,scan(p),"team",true);
  const before = structuredClone(p);
  assert.throws(() => saveBuildPlan(p,{...save,requestId:nonce}),/20 teams/);
  assert.deepEqual(p,before);
});


test("general conversation sends no roster or inventory and cannot create a save action", () => {
  const p = player();
  const body = makePlannerPrompt(p, [], "build", "How do I build for doubles?", true);
  for (const secret of [first.nickname, first.id, "leftovers", "Candidate context:", "Pikachu"]) assert.ok(!body.includes(secret));
  assert.equal(reviewPlannerReply(reply([a]),p,[],"build",false).save,null);
});

test("a selected saved build keeps its name and ID; stale writes never touch it", () => {
  const p = player();
  p.builds = [{id:"preset-one",name:"Original",pokemonId:first.id,moves:["recover"],item:null}];
  const old = structuredClone(p);
  const target = {id:"preset-one",version:planTargetVersion("build",p.builds[0])};
  const save = reviewPlannerReply(reply([a]),p,scan(p),"build",false).save;
  assert.throws(() => saveBuildPlan(p,{...save,requestId:nonce,target:{...target,version:"stale"}}),/preset changed/);
  assert.deepEqual(p,old);
  saveBuildPlan(p,{...save,requestId:nonce,target});
  saveBuildPlan(p,{...save,requestId:nonce,target});
  assert.deepEqual(p.builds,[{...old.builds[0],moves:["surf","thunderbolt"]}]);
  assert.deepEqual(p.party,old.party);
});

test("updating a saved team replaces only its slots and never overwrites shared builds", () => {
  const p = player();
  const shared = {id:"old-build",name:"Shared",pokemonId:first.id,moves:["recover"],item:null};
  const roster = [{pokemonId:first.id,buildId:shared.id}];
  p.builds = [shared];
  p.buildTeams = [{id:"update-me",name:"My team",slots:roster},{id:"leave-me",name:"Other team",slots:roster}];
  const before = structuredClone(p);
  const target = {id:"update-me",version:planTargetVersion("team",p.buildTeams[0])};
  const save = reviewPlannerReply(reply(),p,scan(p),"team",false).save;
  const broken = structuredClone(save);
  broken.slots[1].moves = ["splash"];
  assert.throws(() => saveBuildPlan(p,{...broken,requestId:nonce,target}),/currently available/);
  assert.deepEqual(p,before);
  saveBuildPlan(p,{...save,requestId:nonce,target});
  assert.equal(p.buildTeams.length,2);
  assert.equal(p.buildTeams[0].id,"update-me");
  assert.equal(p.buildTeams[0].name,"My team");
  assert.deepEqual(p.buildTeams[1],before.buildTeams[1]);
  assert.deepEqual(p.builds[0],before.builds[0]);
  assert.deepEqual(p.party,before.party);
});

test("ideal recommendations expose real requirements without granting anything", async () => {
  const { moveAcquisition, heldItemAcquisition } = await import("../shared/ai-acquisition.js");
  const p = player(), candidates = scan(p);
  const raw = JSON.stringify({message:"Aim for Hydro Pump and a Macho Brace.",ideal:{name:"Long-term",members:[
    {...a,moves:["hydropump"],item:"machobrace"},
  ]},proposal:null,suggestions:[]});
  const data = reviewPlannerReply(raw,p,candidates,"build",false);
  assert.equal(data.ideal.members[0].moves[0],"hydropump");
  assert.equal(data.save,null);
  assert.match(moveAcquisition(p,first,"hydropump").text,/Lv\. 55/);
  assert.match(heldItemAcquisition(p,"machobrace").text,/Become Kanto Champion/);
  p.trainerBattles = {rival:{done:["champion"]}};
  assert.deepEqual(heldItemAcquisition(p,"machobrace"),{id:"machobrace",shop:"bp",text:"BP Shop · 16 BP"});
  assert.equal(p.items.machobrace,undefined);
});


test("team save reuses exact owned builds at capacity and names only those it creates", () => {
  const p = player();
  const saved = {id:"matching",name:"Existing support",pokemonId:first.id,moves:["surf","thunderbolt"],item:null};
  const other = {...saved,id:"other",pokemonId:second.id};
  const reordered = {...saved,id:"reordered",moves:["thunderbolt","surf"]};
  const equipped = {...saved,id:"equipped",item:"leftovers"};
  p.builds = [other,reordered,equipped,saved, ...Array.from({length:MAX_BUILDS - 5}, (_, i) => ({...reordered,id:"filler-"+i}))];
  const original = structuredClone(p.builds);
  const { save } = reviewPlannerReply(reply(),p,scan(p),"team",false);
  assert.equal(matchingPlanBuild(p,save.slots[0]), saved);
  const plan = {...save,name:"My doubles team",requestId:nonce,slots:[
    {...save.slots[0],name:"Do not rename"},
    {...save.slots[1],name:"My fast attacker"},
  ]};
  saveBuildPlan(p,plan);
  assert.equal(p.builds.length,MAX_BUILDS);
  assert.deepEqual(p.builds.slice(0,-1),original);
  assert.equal(p.builds.at(-1).name,"My fast attacker");
  assert.equal(p.buildTeams[0].name,"My doubles team");
  assert.deepEqual(p.buildTeams[0].slots.map(s => s.buildId),["matching",p.builds.at(-1).id]);

  const preferred = {...saved,id:"linked-match"};
  p.builds = [...p.builds.slice(1),preferred];
  p.buildTeams[0].slots[0].buildId = preferred.id;
  const target = {id:p.buildTeams[0].id,version:planTargetVersion("team",p.buildTeams[0])};
  saveBuildPlan(p,{...plan,requestId:"a".repeat(32),target});
  assert.equal(p.buildTeams[0].slots[0].buildId,"linked-match");
  assert.equal(p.builds.length,MAX_BUILDS);
});

test("new AI build names must contain usable text and persist on create", () => {
  const p = player();
  const {save} = reviewPlannerReply(reply([a]),p,scan(p),"build",false);
  assert.throws(() => saveBuildPlan(p,{...save,name:" <> ",requestId:nonce}),/complete build/);
  assert.throws(() => saveBuildPlan(p,{...save,name:"Custom build",requestId:nonce,slots:[{...save.slots[0],name:" <> "}]}),/incomplete/);
  assert.deepEqual(p.builds,[]);
  saveBuildPlan(p,{...save,name:"Custom build",requestId:nonce});
  assert.equal(p.builds[0].name,"Custom build");
});

test("Gen 4 planner verifies direct moves and explains Encore inheritance on Wobbuffet", async () => {
  const { moveAcquisition, plannerMoveOptions } = await import("../shared/ai-acquisition.js");
  const p = player(), first = p.party[0], second = p.party[1];
  Object.assign(first,{ species:"Altaria", level:70, moveIds:["perishsong","sing"], learnedMoveIds:[] });
  Object.assign(second,{ species:"Wobbuffet", level:50, moveIds:["counter","safeguard"], learnedMoveIds:[] });
  p.items.tm17 = 1;
  assert.equal(moveAcquisition(p,first,"protect"), null);
  assert.match(moveAcquisition(p,second,"encore").text, /Wynaut before evolving/);
  assert.equal(moveAcquisition(p,second,"encore").teach, undefined);
  assert.ok(plannerMoveOptions(first).direct.includes("protect"));
  assert.ok(!plannerMoveOptions(second).direct.includes("encore"));
  assert.ok(plannerMoveOptions(second).inherited.includes("encore"));
  const candidates = plannerCandidates(p,[first.id,second.id]);
  assert.match(makePlannerPrompt(p,candidates,"team","Perish trap",false), /Platinum-based Generation 4/);
  const fallback = {name:"Safe",members:[{...a,moves:["sing"]},{...b,moves:["safeguard"]}]};
  for (const illegal of ["surf","moonblast"]) {
    const out = reviewPlannerReply(JSON.stringify({
      message:"Recommendation", proposal:fallback, ideal:{name:"Invalid",members:[{...a,moves:["protect"]},{...b,moves:[illegal]}]},
    }),p,candidates,"team",false);
    assert.equal(out.ideal,null);
    assert.ok(out.save);
    assert.match(out.warning,/Gen 4/);
  }
});

test("roster mode indexes boxed species and prioritizes named Pokémon without private identifiers", () => {
  const p = player();
  p.party.push(...Array.from({length:25}, (_, i) => ({...second,id:`private-box-${i}`,species:"Magnemite"})));
  p.party.push({...second,id:"closer",species:"Wobbuffet",moveIds:["counter"]});
  const ids = rosterPlannerIds(p,[first.id],"Build with Wobbuffet");
  assert.ok(ids.includes("closer"));
  assert.ok(ids.length <= 20);
  const roster = plannerCandidates(p,ids);
  const prompt = makePlannerPrompt(p,roster,"team","Help me choose",false,null,{shareRoster:true,anchorIDs:[first.id]});
  const prefix = "Candidate context: ";
  const context = JSON.parse(prompt.split("\n").find(line=>line.startsWith(prefix)).slice(prefix.length));
  assert.deepEqual(context.rosterIndex.party, ["Staryu"]);
  assert.ok(context.rosterIndex.collection.includes("Wobbuffet"));
  assert.deepEqual(context.rosterIndex.anchors,["P1"]);
  assert.ok(!prompt.includes("private-box-"));
  assert.ok(!prompt.includes(first.nickname));
  assert.ok(!makePlannerPrompt(p,roster,"team","Help me choose",false,null).includes("rosterIndex"));
});

test("each alternative passes the same ownership and Gen 4 validation", () => {
  const p = player(), roster = scan(p);
  const options = JSON.stringify({message:"Try either one",proposal:{name:"First",members:[a]},recommendations:[
    {proposal:{name:"Good",members:[{...a,moves:["recover"]}]}},
    {proposal:{name:"Not owned",members:[{...a,ref:"P100"}]}},
    {proposal:{name:"Not legal",members:[{...a,moves:["splash"]}]}},
  ]});
  assert.equal(reviewPlannerReply(options,p,roster,"build",false).save.name,"First");
  assert.deepEqual(reviewPlannerAlternatives(options,p,roster,"build",false).map(x=>x.save.name),["Good"]);
});

test("the party and box scope are disjoint, and neither leaks excluded species in suggestions", () => {
  const p = player();
  for (const [choice, expected, excluded] of [
    [{party:true,collection:false},"Staryu","Pikachu"],
    [{party:false,collection:true},"Pikachu","Staryu"],
  ]) {
    const scoped = scopedPlannerPlayer(p,choice);
    const candidates = plannerCandidates(scoped,rosterPlannerIds(scoped,[],"Recommend a teammate"));
    assert.deepEqual(candidates.map(row=>row.label),[expected]);
    const prompt = makePlannerPrompt(p,candidates,"team","Recommend a teammate",true,null,{shareRoster:true,rosterPlayer:scoped});
    assert.ok(prompt.includes(expected));
    assert.ok(!prompt.toLowerCase().includes(excluded.toLowerCase()));
  }
  assert.deepEqual(scopedPlannerPlayer(p,{}).party,[]);
});

test("on-device prompt supports an opted-in bounded shortlist without private account identifiers", () => {
  const p = player();
  const scoped = scopedPlannerPlayer(p, { party:true });
  const prompt = makeLocalPlannerPrompt(p, scan(scoped), "team", "Help with Thunderbolt", { rosterPlayer:scoped, anchorIDs:[first.id] });
  assert.match(prompt, /Generation 4/);
  assert.match(prompt, /"ref":"P1","species":"Staryu"/);
  assert.match(prompt, /"anchor":true/);
  assert.match(prompt, /thunderbolt/);
  for (const secret of [p.name,p.email,p.trainerId,first.id,first.nickname,"Pikachu","masterball"])
    assert.ok(!prompt.includes(secret), secret);
  const general = makeLocalPlannerPrompt(p, [], "build", "Help with type matchups");
  assert.match(general, /"roster":\[\]/);
  assert.doesNotMatch(general, /Staryu|Pikachu|leftovers/);
  const many = {...p, party:Array.from({length:40}, (_,i) => ({...first,id:String(i),species:"Mewtwo",level:100}))};
  const bounded = makeLocalPlannerPrompt(many, scan(many), "team", "Team", { rosterPlayer:many });
  assert.ok(new TextEncoder().encode(bounded).length <= 7000);
  assert.equal([...bounded.matchAll(/"ref":"P\d+"/g)].length,6);
});
