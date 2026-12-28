import { test, expect } from "@playwright/test";
import { Battle } from "@pkmn/sim";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const trainer = "battle/mus_vs_trainer.wav";
const stem = "battle/mus_trainer_final_pulse.wav";
const victory = "battle/mus_fanfare_champion.wav";

const seedChampion = () => {
  const {store, client} = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, {
    currentRegion: "kanto", regionChampions: [], regionsOpen: [],
    leagueRun: {active: true, step: 4, region: "kanto", startedAt: Date.now()},
  });
  data.player.trainerBattles.rival.done = [];
  store.setItem(GUEST_KEY, JSON.stringify(data));
  client.api("trainer/battle", {id:"champion"});
  const saved = JSON.parse(store.getItem(GUEST_KEY));
  // Load a real Champion battle near its end. The next replacement and victory
  // still go through the actual battle engine and visual event queue.
  const engine = Battle.fromJSON(saved.battle.state);
  const lead = engine.p2.active[0], last = engine.p2.pokemon.at(-1);
  lead.hp = 1;
  last.hp = Math.floor(last.maxhp / 3);
  for (const pokemon of engine.p2.pokemon) {
    if (pokemon !== lead && pokemon !== last) {
      pokemon.hp = 0;
      pokemon.fainted = true;
    }
  }
  engine.p2.pokemonLeft = 2;
  engine.turn = 5;
  saved.battle.state = engine.toJSON();
  return saved;
};

async function openChampion(page, backend) {
  await page.emulateMedia({colorScheme: "dark", reducedMotion: "reduce"});
  await page.addInitScript(({saved, backend}) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(saved));
    localStorage.setItem("rivals.whats-changed.v1", "999.0.0");
    localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({battleSpeed: 3, textSpeed: "instant", maxVolume: 40}));
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon","trainers","gym","idle","quests","journal","research","oak-lab","battle-shortcut"]));
    window.musicEvents = [];
    window.nativeAudioCalls = [];
    window.addEventListener("rivals:audio", e => window.musicEvents.push(e.detail));
    if (backend === "native") {
      // Exercise the frontend native-bridge contract; AVAudioPlayer's real
      // output is tested separately on device.
      Object.defineProperty(window, "webkit", {value: {messageHandlers: {
        rivalsAudio: {postMessage: async message => {
          window.nativeAudioCalls.push(message);
          return {ok: true, duration: 2.5, outputVolume: 0.5};
        }},
      }}});
    }
  }, {saved: seedChampion(), backend});
  await page.goto("/");
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  await expect(page.locator(".hp-panel.enemy")).toHaveAttribute("data-species", "Pidgeot");
  await expect(page.getByRole("button", {name: /^Thunderbolt PP/})).toBeEnabled();
}

const clips = (page, path) => page.evaluate(path => window.musicEvents.filter(event=>event.path===path && event.type!=="fade"), path);
for (const backend of ["web","native"]) test(`Champion final send-out layers over uninterrupted trainer music (${backend})`, async ({page}) => {
  test.setTimeout(60_000);
  await openChampion(page, backend);
  await expect.poll(async()=> (await clips(page,trainer)).length).toBe(1);
  expect(await clips(page,stem)).toHaveLength(0);
  await page.getByRole("button",{name:/^Thunderbolt PP/}).click();
  await expect(page.locator(".hp-panel.enemy")).toHaveAttribute("data-species","Charizard");
  await expect.poll(async()=> (await clips(page,stem)).length).toBe(1);
  expect(await clips(page,trainer)).toHaveLength(1);
  await expect(page.getByRole("button",{name:/^Thunderbolt PP/})).toBeEnabled();
  if (backend === "native") {
    const [base,layer] = await page.evaluate(paths => window.nativeAudioCalls.filter(c=>paths.includes(c.path)),[trainer,stem]);
    expect(layer.phaseSync.id).toBe(base.id);
    expect(layer.volume).toBeCloseTo(.35 * .4);
    expect(layer.loop).toBe(true);
    expect(await page.evaluate(id=>window.nativeAudioCalls.some(c=>c.action==="stop"&&c.id===id),base.id)).toBe(false);
  } else {
    const [layer] = await clips(page,stem);
    expect(layer.type).toBe("music-layer");
    expect(layer.delay).toBeGreaterThanOrEqual(.05 - 1e-8);
    expect(layer.delay).toBeLessThan(.36);
  }
  if (process.env.RIVALS_CHAMPION_MUSIC_CAPTURE && backend === "web") {
    await page.screenshot({path:process.env.RIVALS_CHAMPION_MUSIC_CAPTURE,scale:"css",animations:"disabled"});
  }
  const beforeMute = await page.evaluate(() => window.nativeAudioCalls.length);
  await page.getByRole("button",{name:"Mute battle sound"}).click();
  await expect(page.getByRole("button",{name:"Unmute battle sound"})).toBeVisible();
  if (backend === "native") {
    const commands = await page.evaluate(from => window.nativeAudioCalls.slice(from), beforeMute);
    expect(commands.some(command => command.action === "stopAll")).toBe(true);
  }
  await page.getByRole("button",{name:"Unmute battle sound"}).click();
  await expect.poll(async()=> (await clips(page,stem)).length).toBe(2);
  await page.getByRole("button",{name:/^Thunderbolt PP/}).click();
  await expect.poll(async()=> (await clips(page,victory)).length).toBe(1);
  expect(await clips(page,stem)).toHaveLength(2);
});
