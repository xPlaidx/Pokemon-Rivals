import { test, expect } from "@playwright/test";
import { Battle } from "@pkmn/sim";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { gymTrainersAt } from "../shared/trainers.js";

const audioPath = name => `battle/${name}.wav`;
const gym = "pewter-gym";
function seedGym() {
  const {store,client} = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  const teamIds = data.player.teamIds.slice(0,3);
  Object.assign(data.player, {
    currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[],teamIds,
    gymRun:{active:true,gym,area:gym,region:"kanto",step:gymTrainersAt(gym).length,teamIds,startedAt:Date.now()},
    pokedex:{seen:[],caught:Array.from({length:9},(_,i)=>`qa-${i}`)},
    trainerBattles:{trainers:{},rival:{done:[]}},
  });
  store.setItem(GUEST_KEY,JSON.stringify(data));
  client.api("trainer/battle",{id:gym});
  const saved = JSON.parse(store.getItem(GUEST_KEY));
  const engine = Battle.fromJSON(saved.battle.state);
  engine.p2.active[0].hp = 1;
  engine.p2.pokemon.at(-1).hp = 1;
  engine.p1.active[0].hp = Math.ceil(engine.p1.active[0].maxhp * .08);
  engine.p1.pokemon.forEach(m => { m.item = ""; });
  engine.turn = 5;
  saved.battle.state = engine.toJSON();
  return saved;
}
function seedRoute() {
  const {store} = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player,{currentRegion:"kanto",regionsOpen:[],regionChampions:[]});
  data.player.trainerBattles.rival.done=[];
  return data;
}
async function boot(page, save, native, prefs) {
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
  await page.route("**/api/**", route=>route.abort());
  await page.addInitScript(({save,native,prefs})=>{
    localStorage.setItem("rivals.mode","guest");
    localStorage.setItem("rivals.guest.v1",JSON.stringify(save));
    localStorage.setItem("rivals.whats-changed.v1","999.0.0");
    localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:3,textSpeed:"instant",...prefs}));
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","trainers","gym","idle","quests","journal","research","oak-lab","battle-shortcut"]));
    window.musicEvents=[];
    window.nativeAudioCalls=[];
    window.addEventListener("rivals:audio", e=>window.musicEvents.push(e.detail));
    if (native) Object.defineProperty(window,"webkit",{value:{messageHandlers:{
      rivalsAudio:{postMessage:async message=>{
        window.nativeAudioCalls.push(message);
        return {ok:true,duration:2.5,outputVolume:.5};
      }},
    }}});
  },{save,native,prefs});
  await page.goto("/");
}
const events = (page, path, includingFade=false) => page.evaluate(({path,includingFade})=>
  window.musicEvents.filter(e=>e.path===path && (includingFade || e.type!=="fade")),{path,includingFade});
const waitFor = async (page, name) => {
  const path = audioPath(name);
  await expect.poll(async()=> (await events(page,path)).length).toBe(1);
  return (await events(page,path))[0];
};
for (const native of [false,true]) {
  test(`Gym final cue, red HP and regional victory through the ${native?"iOS bridge":"Web Audio"}`, async ({page})=>{
    await boot(page,seedGym(),native,{maxVolume:50,musicVolume:40,cryVolume:30,effectsVolume:20,lowHpMusic:true});
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
    const base = await waitFor(page,"mus_vs_trainer");
    expect(base.gain).toBeCloseTo(.35*.5*.4);
    expect((await waitFor(page,"mus_low_hp_pulse")).gain).toBeCloseTo(.35*.5*.4);
    const attack = page.getByRole("button",{name:/^Psychic PP/});
    await attack.click();
    const stem = await waitFor(page,"mus_gym_final_pulse");
    expect(stem.type).toBe("music-layer");
    expect(stem.gain).toBeCloseTo(.19*.5*.4);
    expect(await events(page,audioPath("mus_vs_trainer"),true)).toHaveLength(1);
    expect(await events(page,audioPath("mus_trainer_final_pulse"))).toHaveLength(0);
    expect(await events(page,audioPath("mus_low_hp_pulse"))).toHaveLength(1);
    expect((await waitFor(page,"se_ball_open")).gain).toBeCloseTo(.65*.5*.2);
    const cries = await events(page,"cries/095.wav");
    if (cries.length) expect(cries[0].gain).toBeCloseTo(.65*.5*.3);
    if (native) {
      const commands = await page.evaluate(()=>window.nativeAudioCalls);
      const baseCommand = commands.find(c=>c.path==="battle/mus_vs_trainer.wav");
      const stemCommand = commands.find(c=>c.path==="battle/mus_gym_final_pulse.wav");
      expect(stemCommand.phaseSync.id).toEqual(baseCommand.id);
    }
    await attack.click();
    expect((await waitFor(page,"mus_fanfare_kanto")).gain).toBeCloseTo(.35*.5*.4);
    if (native) {
      const paths = ["battle/mus_vs_trainer.wav","battle/mus_low_hp_pulse.wav"];
      const commands = await page.evaluate(()=>window.nativeAudioCalls);
      for (const path of paths) {
        const source = commands.find(c=>c.path===path);
        expect(commands.some(c=>c.id===source.id && c.action==="fade")).toBe(true);
      }
    } else {
      expect((await events(page,audioPath("mus_vs_trainer"),true)).map(e=>e.type)).toContain("fade");
      expect((await events(page,audioPath("mus_low_hp_pulse"),true)).map(e=>e.type)).toContain("fade");
    }
  });
}

test("opt-in cave ambience uses the effects mix and fades on battle entry", async ({page})=>{
  await boot(page,seedRoute(),false,{maxVolume:50,effectsVolume:60,routeAmbience:true});
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Expeditions/}).click();
  await page.locator(".expedition-region").filter({hasText:"Kanto"}).click();
  await page.getByRole("searchbox",{name:/find a location/i}).fill("Mt. Moon");
  await page.getByRole("button",{name:"Open Mt. Moon",exact:true}).first().click();
  expect((await waitFor(page,"ambience_cave")).gain).toBeCloseTo(.26*.5*.6);
  await page.getByRole("button",{name:"Explore Mt. Moon",exact:true}).last().click();
  await waitFor(page,"mus_vs_wild");
  const cue = await events(page,audioPath("ambience_cave"),true);
  expect(cue.map(e=>e.type)).toEqual(["ambience","fade"]);
  expect(await events(page,audioPath("mus_low_hp_pulse"))).toHaveLength(0);
});

test("a red HP Gym battle stays quiet without the opt-in", async ({page})=>{
  await boot(page,seedGym(),true,{lowHpMusic:false});
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  await waitFor(page,"mus_vs_trainer");
  await expect(page.getByRole("button",{name:/^Psychic PP/})).toBeEnabled();
  expect(await events(page,audioPath("mus_low_hp_pulse"))).toHaveLength(0);
});
