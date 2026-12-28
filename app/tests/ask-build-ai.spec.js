import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { catalog } from "../shared/game-data.js";
import { GUEST_KEY } from "../src/guest.js";

async function openBuild(page, { beta = true, gemini, personal = false, apple = null, nativeViewport = false, alreadyConnected = false, gear = false, matchingBuild = false, protect = null, boxed = false } = {}) {
  const { store, client } = setup();
  const fixture = JSON.parse(store.getItem(GUEST_KEY));
  const player = fixture.player;
  Object.assign(player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  player.trainerBattles.rival.done = [];
  if (boxed) player.teamIds = player.teamIds.filter(id => id !== "qa-5");
  const p = player.party.find(c => c.id === player.teamIds[0]);
  Object.assign(p, { species: "Mewtwo", moveIds: ["psychic", "recover"], learnedMoveIds: ["icebeam"], heldItem: null });
  if (protect) {
    Object.assign(p, { species:"Altaria", level:70, moveIds:["perishsong","roost","sing","dragonclaw"], learnedMoveIds:["perishsong","roost","sing","dragonclaw"] });
    player.oak = { projects:{ tm1:1500, supplies:5000 } };
    player.pokedex = { ...player.pokedex, caught:Object.keys(catalog.pokemon).slice(0,80) };
    player.items.tm17 = protect === "owned" ? 1 : 0;
  }
  if (gear) {
    player.oak = { projects: { curios:1600 } };
    player.pokedex = { ...player.pokedex, caught:Object.keys(catalog.pokemon).slice(0,80) };
    delete player.items.mysticwater;
  }
  player.builds = [{ id: "old-build", pokemonId: p.id, name: "Tower setup", item: null, moves: matchingBuild ? ["recover","icebeam"] : ["psychic"] }];
  if (gemini) {
    store.setItem(GUEST_KEY, JSON.stringify(fixture));
    await page.route("**/api/**", async route => {
      const path = new URL(route.request().url()).pathname.replace("/api/", "");
      const body = route.request().method() === "POST" ? route.request().postDataJSON() : undefined;
      if (path === "builds/gemini") return gemini(route, body);
      try { await route.fulfill({ json: (await client.api(path, body)) ?? null }); }
      catch (error) { await route.fulfill({ status: 400, json: { error: error.message } }); }
    });
  } else {
    await page.route("**/api/**", route => route.abort());
  }
  await page.addInitScript(({ key, beta, fixture, online, personal, apple, alreadyConnected, nativeViewport }) => {
    if (online) {
      localStorage.removeItem("rivals.mode");
      localStorage.setItem("rivals.token", "fixture-rivals-session");
      localStorage.setItem("rivals.token.server", "");
      localStorage.setItem("rivals.ai-build-provider.v1", "gemini");
    } else localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "quests", "research"]));
    if (beta) {
      localStorage.setItem("rivals.update-channel.v1", "beta");
      localStorage.setItem("rivals.beta-access.v1", "fixture-beta-access");
    }
    localStorage.setItem(key, JSON.stringify(fixture));
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.lastCopy = text; } } });
    window.webkit = { messageHandlers: { rivalsAppInfo: { postMessage: async ({ url }) => { window.lastExternal = url; return true; } } } };
    if (nativeViewport) {
      window.rotomViewportCalls = [];
      window.webkit.messageHandlers.rivalsRotomViewport = {postMessage:async value => { window.rotomViewportCalls.push(value); }};
    }
    if (apple) {
      window.appleCalls = [];
      window.appleState = apple;
      window.webkit.messageHandlers.rivalsAppleIntelligence = { postMessage: async body => {
        window.appleCalls.push(body);
        if (body.action === "status") return window.appleState;
        if (body.action === "ask" && body.prompt.includes('"ref":"P1"')) return {reply:JSON.stringify({
          message:"On-device Ice Beam suggestion.", proposal:{ name:"Local ice support", members:[{
            ref:"P1", name:"Ice support", moves:[body.prompt.endsWith('Player message: "Suggest illegal moves"') ? "splash" : "icebeam", "recover"], item:null,
          }]},
        })};
        return {reply:JSON.stringify({message:"On-device general advice."})};
      }};
    }
    if (personal) {
      window.calls = [];
      let connected = false;
      let activeProfile;
      let stop;
      window.webkit.messageHandlers.rivalsPersonalChatGPT = { postMessage: async body => {
        window.calls.push(body);
        if (!body.profile) throw Error("Choose a Rivals profile before connecting ChatGPT.");
        if (activeProfile !== body.profile) {
          if (!["status", "connect"].includes(body.action)) throw Error("Connect ChatGPT for this Rivals profile.");
          activeProfile = body.profile;
          connected = alreadyConnected;
        }
        if (body.action === "connect") connected = true;
        if (body.action === "disconnect") connected = false;
        if (body.action === "cancelAsk") { stop?.(Error("Stopped.")); stop = null; return { canceled: true }; }
        if (body.action !== "ask") return { connected };
        if (body.prompt.includes("Transport failure")) throw Error("Connection interrupted.");
        if (body.prompt.includes("Hold for stop")) return new Promise((_, reject) => { stop = reject; });
        if (body.prompt.endsWith('Player message: "Build around Mewtwo"')) return {reply: JSON.stringify({
          message:"Build around Mewtwo with speed control and a defensive partner.", proposal:null, suggestions:[],
        })};
        if (body.prompt.includes("Explain the strategy")) return {reply: JSON.stringify({
          message:"Lead with fast pressure.", proposal:null, suggestions:[],
        })};
        if (!body.prompt.includes("Candidate context:")) return {reply: JSON.stringify({
          message:"General advice for any Pokémon.", proposal:null, suggestions:[{species:"Scizor",reason:"Useful Steel coverage."},{species:"Mewtwo",reason:"Already owned."}],
        })};
        const member = { ref:"P1", name:"Ice support", moves:["recover","icebeam"], item:null };
        const team = body.prompt.includes("A team proposal");
        const members = team ? [member, {ref:"P2",name:"Ground coverage",moves:["earthquake"],item:null}] : [member];
        if (body.prompt.endsWith('Player message: "Protect on Altaria"')) return {reply:JSON.stringify({
          message:"Protect lets a partner act safely.",
          ideal:{name:"Perish singer",members:[{...member,name:"Perish singer",moves:["perishsong","roost","protect","dragonclaw"]}]},
          proposal:{name:"Perish singer",members:[{...member,name:"Perish singer",moves:["perishsong","roost","sing","dragonclaw"]}]},
          suggestions:[],
        })};
        if (body.prompt.includes("Ideal gear")) return {reply: JSON.stringify({
          message:"Here is the full build and what works today.",
          ideal:{name:"Ideal support",members:[{...member,moves:body.prompt.includes("with Thunderbolt") ? ["recover","thunderbolt"] : ["recover","icebeam"],item:"mysticwater"}]},
          proposal:{name:"Ice support",members:[member]}, suggestions:[],
        })};
        if (body.prompt.includes("Two build choices")) return {reply:JSON.stringify({
          message:"Two ways to use your roster.",
          proposal:{name:"Ice support",members:[member]},
          recommendations:[
            {proposal:{name:"Fast pressure",members:[{...member,name:"Fast pressure",moves:["psychic","recover"]}]}},
            {proposal:{name:"Invalid option",members:[{...member,ref:"P999"}]}}
          ], suggestions:[],
        })};
        if (body.prompt.includes("Illegal move")) member.moves = ["splash"];
        return {reply: JSON.stringify({
          message: body.history.length ? "I kept Ice Beam for coverage." : "Ice Beam adds coverage.",
          proposal: {name: team ? "Balanced pair" : "Ice support",members},
          suggestions: team ? [{species:"Scizor",reason:"Adds a Steel resistance."},{species:"Mewtwo",reason:"Already owned."}] : [],
        })};
      }};
    }
  }, { key: GUEST_KEY, beta, fixture, online: !!gemini, personal, apple, alreadyConnected, nativeViewport });
  await page.goto("/");
  return p.id;
}
const buildDropdown = async page => {
  await page.locator(".home-party-sprites button").first().click();
  const dropdown = page.getByRole("region", { name: "Pokémon details page" }).locator("details.build-advice");
  await dropdown.locator("summary").click();
  return dropdown;
};
const read = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
const sample = JSON.stringify({ name: "Ice support", moves: ["recover", "icebeam"], item: null, reason: "More coverage." });

test("phone: choose Claude in Settings, copy prompt, validate reply, and save separately", async ({page}) => {
  await page.setViewportSize({width: 375, height: 667});
  const id = await openBuild(page);
  await page.getByRole("navigation", {name: "Main navigation"}).getByRole("button", {name: "Battles", exact: true}).click();

  await page.getByRole("button", {name: "Settings", exact: true}).first().click();
  await page.getByLabel("AI provider").selectOption("claude");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("rivals.ai-build-provider.v1"))).toBe("claude");
  await page.reload();
  await (await buildDropdown(page)).getByRole("button", {name: "Rotom AI"}).click();
  const dialog = page.getByRole("dialog", {name: "Rotom AI"});
  await dialog.getByLabel("What should this build do?").fill("Give me an Ice move");
  await dialog.getByRole("button", {name: "Copy prompt & open Claude"}).click();
  await expect.poll(() => page.evaluate(() => window.lastExternal)).toBe("https://claude.ai/new");
  const prompt = await page.evaluate(() => window.lastCopy);
  expect(prompt).toContain("icebeam");
  expect(prompt).not.toContain(id);
  const reply = dialog.getByLabel("Paste the AI reply");
  await reply.fill(JSON.stringify({name:"bad", moves:["splash"], item:null}));
  await dialog.getByRole("button", {name:"Preview build"}).click();
  await expect(dialog.getByRole("alert")).toContainText("aren’t available");
  await expect(dialog.getByRole("button", {name:"Save as new build"})).toHaveCount(0);
  await reply.fill(sample);
  await dialog.getByRole("button", {name:"Preview build"}).click();
  await expect(dialog.getByRole("region",{name:"Build preview"})).toContainText("Ice Beam");
  expect((await read(page)).builds).toHaveLength(1);
  await dialog.getByRole("button", {name:"Save as new build"}).click();
  await expect(dialog.getByRole("status")).toContainText("Saved");
  const after = await read(page);
  expect(after.builds[0].moves).toEqual(["psychic"]);
  expect(after.builds[1]).toMatchObject({name:"Ice support",pokemonId:id,moves:["recover","icebeam"],item:null});
  expect(after.party.find(p => p.id === id).moveIds).toEqual(["psychic", "recover"]);
});

test("ChatGPT is default and overwriting a saved build requires separate confirmation", async ({page}) => {
  const id = await openBuild(page);
  await (await buildDropdown(page)).getByRole("button", {name: "Rotom AI"}).click();
  const dialog = page.getByRole("dialog", {name:"Rotom AI"});
  await expect(dialog.getByRole("button", {name:"Copy prompt & open ChatGPT"})).toBeVisible();
  await dialog.getByLabel("Starting build").selectOption("old-build");
  await dialog.getByLabel("Paste the AI reply").fill(sample);
  await dialog.getByRole("button", {name:"Preview build"}).click();
  await dialog.getByRole("button", {name:"Update existing"}).click();
  expect((await read(page)).builds[0].moves).toEqual(["psychic"]);
  await dialog.getByRole("button", {name:"Confirm update"}).click();
  await expect(dialog.getByRole("status")).toContainText("Updated");
  expect((await read(page)).builds).toEqual([{ id:"old-build",pokemonId:id,name:"Tower setup",item:null,moves:["recover","icebeam"] }]);
});

test("Main does not show Rotom AI", async ({page}) => {
  await openBuild(page,{beta:false});
  await expect((await buildDropdown(page)).getByRole("button",{name:"Rotom AI"})).toHaveCount(0);
});

test("phone: Gemini stays in Rivals, asks consent first, and never auto-saves", async ({ page }) => {
  const requests = [];
  const id = await openBuild(page, { gemini: (route, payload) => {
    requests.push(payload);
    return route.fulfill({ json: { reply: sample } });
  } });
  await (await buildDropdown(page)).getByRole("button", { name: "Rotom AI" }).click();
  const dialog = page.getByRole("dialog", { name: "Rotom AI" });
  await expect(dialog.getByRole("button", { name: "Ask Gemini" })).toBeDisabled();
  await expect(dialog.getByLabel("Paste the AI reply")).toHaveCount(0);
  await dialog.getByLabel("Build goal").selectOption("doubles");
  await dialog.getByRole("checkbox").check();
  expect(requests).toHaveLength(0);
  await dialog.getByRole("button", { name: "Ask Gemini" }).click();
  await expect(dialog.getByRole("region", { name: "Build preview" })).toContainText("Ice Beam");
  expect(requests).toEqual([{ pokemonId: id, goal: "doubles", consent: true, betaToken: "fixture-beta-access" }]);
  expect(await page.evaluate(() => window.lastExternal)).toBeUndefined();
  await dialog.getByRole("button", { name: "Save as new build" }).click();
  await expect(dialog.getByRole("status")).toContainText("Saved");
});

const scopePermission = page => page.getByRole("region", { name:"Share with ChatGPT" });
const allowSend = page => scopePermission(page).getByRole("button", {name:"Allow & send"}).click();
async function deferFirstChoice(page, chat) {
  const scope = scopePermission(page);
  await expect(scope.or(chat.getByRole("textbox",{name:"Your message"})).first()).toBeVisible();
  if (await scope.isVisible()) await scope.getByRole("button",{name:"Not now",exact:true}).click();
}

const reviewPlan = page => page.getByRole("region", {name:"Review recommendation"});
const recommendation = dialog => dialog.getByRole("button", {name:/(Recommendation|Update:).+Review/}).last();

test("personal phone: sharing permission survives a new chat and app reload, but resets on disconnect", async ({page}) => {
  await openBuild(page, {personal:true});
  await page.getByRole("navigation", {name:"Main navigation"}).getByRole("button", {name:"Battles",exact:true}).click();
  const card = page.getByRole("region", {name:"Competitive Teams card"});
  await card.getByRole("button", {name:/^Builds,/}).click();
  const open = () => page.getByRole("button", {name:"Ask Rotom AI about a build"}).click();
  await open();
  const chat = page.getByRole("region", {name:"Rotom AI",exact:true});
  await chat.getByRole("button", {name:"Continue with ChatGPT"}).click();
  await deferFirstChoice(page, chat);
  const send = async (question, expectPermission = false) => {
    await chat.getByRole("textbox", {name:"Your message"}).fill(question);
    await chat.getByRole("button", {name:"Send",exact:true}).click();
    if (expectPermission) await expect(scopePermission(page)).toBeVisible();
    else await expect(chat.getByText(question, {exact:true})).toBeVisible();
  };
  const options = page.locator(".ai-planner").filter({has:page.getByRole("heading", {name:"Chat options",exact:true})});
  await send("First-time question", true);
  await allowSend(page);
  await expect(chat.getByText("General advice for any Pokémon.")).toBeVisible();
  await chat.getByRole("button", {name:"Chat options"}).click();
  await options.getByRole("button", {name:"New chat"}).click();
  await options.getByRole("button", {name:"Start over"}).click();
  await send("Fresh conversation");
  await expect(chat.getByText("General advice for any Pokémon.")).toBeVisible();
  await chat.getByRole("button", {name:"Back to Builds"}).click();
  await open();
  await chat.getByRole("button", {name:"Choose Pokémon"}).click();
  await page.getByRole("region", {name:"Choose Pokémon",exact:true}).getByRole("button", {name:/Mewtwo/}).click();
  await send("New Pokémon question");
  await expect(chat.getByText("Ice Beam adds coverage.")).toBeVisible();
  await expect(scopePermission(page)).toHaveCount(0);

  // Reloading recreates the native sign-in session, not the Rivals profile’s saved choice.
  await page.reload();
  await page.getByRole("navigation", {name:"Main navigation"}).getByRole("button", {name:"Battles",exact:true}).click();
  await card.getByRole("button", {name:/^Builds,/}).click();
  await open();
  await chat.getByRole("button", {name:"Continue with ChatGPT"}).click();
  await deferFirstChoice(page, chat);
  await send("After reopening the app");
  await expect(chat.getByText("General advice for any Pokémon.")).toBeVisible();

  await chat.getByRole("button", {name:"Chat options"}).click();
  await options.getByRole("button", {name:"Disconnect"}).click();
  await chat.getByRole("button", {name:"Continue with ChatGPT"}).click();
  await deferFirstChoice(page, chat);
  await send("After deliberately disconnecting", true);
  expect(await page.evaluate(() => window.calls.filter(call => call.action === "ask").length)).toBe(1);
});

test("personal phone: sign in, talk through a build and save it in one tap", async ({ page }) => {
  if (process.env.RIVALS_PLANNER_PREVIEWS) await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  const id = await openBuild(page, { personal: true });
  await expect((await buildDropdown(page)).getByRole("button", {name:"Rotom AI"})).toHaveCount(0);
  await page.getByRole("navigation", {name:"Main navigation"}).getByRole("button", {name:"Battles",exact:true}).click();
  const card = page.getByRole("region", {name:"Competitive Teams card"});
  await expect(card.getByRole("button", {name:"Rotom AI"})).toHaveCount(0);
  await card.getByRole("button", {name:/^Builds,/}).click();
  const banner = page.getByRole("region", {name:"Rotom AI",exact:true});
  await expect(banner).toHaveClass(/frontier-overview/);
  await expect(banner.getByRole("heading", {name:"Rotom AI"})).toBeVisible();
  if (process.env.RIVALS_PLANNER_PREVIEWS) {
    await page.waitForTimeout(450);
    await page.screenshot({path:"/tmp/rivals-ask-ai-frontier-card.png", scale:"css"});
  }
  await banner.getByRole("button", {name:"Ask Rotom AI about a build"}).click();
  const dialog = page.getByRole("region", {name:"Rotom AI",exact:true});
  await expect(dialog.getByRole("button", {name:"Team",exact:true})).toHaveCount(0);
  await dialog.getByRole("button", {name:"Continue with ChatGPT"}).click();
  await deferFirstChoice(page, dialog);
  await dialog.getByRole("button", {name:"Choose Pokémon"}).click();
  const picker = page.getByRole("region", {name:"Choose Pokémon",exact:true});
  await picker.getByRole("button", {name:"Collection",exact:true}).click();
  await expect(picker.getByRole("button", {name:"Collection",exact:true})).toHaveAttribute("aria-pressed", "true");
  await picker.getByRole("button", {name:"Party",exact:true}).click();
  await picker.getByRole("searchbox", {name:"Search Pokémon"}).fill("Mewtwo");
  await picker.getByRole("button", {name:/Mewtwo/}).click();
  await expect(dialog.getByRole("button", {name:"Choose Pokémon"})).toContainText("Mewtwo");
  await expect(dialog.getByRole("region", {name:"ChatGPT data permission"})).toHaveCount(0);
  expect((await dialog.boundingBox()).height).toBeGreaterThan(600);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("navigation", {name:"Main navigation"})).toHaveCount(0);
  for (const width of [320, 393]) {
    await page.setViewportSize({width, height:780});
    const [header, field] = await Promise.all([
      dialog.getByRole("heading", {name:"Rotom AI"}).boundingBox(),
      dialog.getByRole("textbox", {name:"Your message"}).boundingBox(),
    ]);
    expect(header.x).toBeGreaterThan(0);
    expect(field.x + field.width).toBeLessThan(width);
    await expect.poll(async () => {
      const box = await dialog.getByRole("textbox", {name:"Your message"}).boundingBox();
      return box.y + box.height;
    }).toBeLessThan(780);
  }
  if (process.env.RIVALS_PLANNER_PREVIEWS) await page.screenshot({path:"/tmp/rivals-ai-sheet-empty.png", scale:"css"});
  await dialog.getByRole("button", {name:"Best role", exact:true}).click();
  await expect(scopePermission(page)).toBeVisible();
  expect(await page.evaluate(() => window.calls.filter(r => r.action === "ask").length)).toBe(0);
  await scopePermission(page).getByRole("button", {name:"Not now"}).click();
  expect(await page.evaluate(() => window.calls.at(-1))).toMatchObject({action:"connect", profile:expect.stringMatching(/^local:/)});
  const goal = dialog.getByRole("textbox", {name:"Your message"});
  await goal.fill("Illegal move");
  const send = dialog.getByRole("button", {name:"Send",exact:true});
  await send.click();
  await allowSend(page);
  await expect(dialog.getByText("These moves aren’t available", {exact:false})).toBeVisible();
  await expect(dialog.getByRole("button", {name:"Save new build"})).toHaveCount(0);
  await dialog.getByRole("button", {name:"Use what I have",exact:true}).click();
  await expect(recommendation(dialog)).toContainText("Ice support");
  expect((await read(page)).builds).toHaveLength(1);
  await goal.fill("Refine for doubles.");
  await send.click();
  await expect(dialog.getByText("I kept Ice Beam for coverage.").last()).toBeVisible();
  const request = await page.evaluate(() => window.calls.at(-1));
  expect(request.history.map(row => row.role)).toEqual(["user","assistant","user","assistant"]);
  expect(JSON.stringify(request)).not.toContain(id);
  await recommendation(dialog).click();
  await expect(reviewPlan(page).getByRole("region", {name:"Recommendation preview"})).toContainText("Ice Beam");
  await reviewPlan(page).getByLabel("Save to").selectOption("old-build");
  await reviewPlan(page).getByRole("button", {name:"Update saved build", exact:true}).click();
  await expect(dialog.getByRole("status")).toContainText("Updated");
  const edited = await read(page);
  expect(edited.builds).toHaveLength(1);
  expect(edited.builds[0]).toMatchObject({id:"old-build",name:"Tower setup",moves:["recover","icebeam"]});
  expect((await read(page)).party.find(p => p.id === id).moveIds).toEqual(["psychic","recover"]);
  const options = page.locator(".ai-planner").filter({has:page.getByRole("heading", {name:"Chat options",exact:true})});
  await dialog.getByRole("button", {name:"Choose Pokémon"}).click();
  await picker.getByRole("button", {name:"Close Pokémon picker"}).click();
  await expect(dialog.getByText("I kept Ice Beam for coverage.").last()).toBeVisible();
  await dialog.getByRole("button", {name:"Chat options"}).click();
  await options.getByRole("button", {name:"Turn off sharing"}).click();
  await options.getByRole("button", {name:"Back to chat"}).click();
  await goal.fill("New question");
  const sentBefore = await page.evaluate(() => window.calls.filter(r => r.action === "ask").length);
  await send.click();
  await expect(scopePermission(page)).toBeVisible();
  await scopePermission(page).getByRole("button", {name:"Not now"}).click();
  expect(await page.evaluate(() => window.calls.filter(r => r.action === "ask").length)).toBe(sentBefore);
  await dialog.getByRole("button", {name:"Chat options"}).click();
  await options.getByRole("button", {name:"New chat"}).click();
  await options.getByRole("button", {name:"Keep chatting"}).click();
  await options.getByRole("button", {name:"Back to chat"}).click();
  await expect(dialog.getByText("I kept Ice Beam for coverage.").last()).toBeVisible();
  await dialog.getByRole("button", {name:"Chat options"}).click();
  await options.getByRole("button", {name:"Disconnect"}).click();
  await expect(dialog.getByRole("button", {name:"Continue with ChatGPT"})).toBeVisible();
  await dialog.getByRole("button", {name:"Back to Builds"}).click();
  await page.getByRole("button", {name:"Ask Rotom AI about Tower setup",exact:true}).click();
  await dialog.getByRole("button", {name:"Continue with ChatGPT"}).click();
  await deferFirstChoice(page, dialog);
  await expect(dialog.getByText("Saved: Tower setup")).toBeVisible();
  await dialog.getByRole("textbox", {name:"Your message"}).fill("Try this preset for doubles");
  await dialog.getByRole("button", {name:"Send",exact:true}).click();
  await allowSend(page);
  const quick = dialog.getByRole("button", {name:"Update saved build: Tower setup",exact:true});
  await expect(quick).toBeVisible();
  const updatePrompt = await page.evaluate(() => window.calls.at(-1).prompt);
  expect(updatePrompt).toContain("currentSavedPreset");
  expect(updatePrompt).not.toContain("Tower setup");
  await quick.click();
  await expect(dialog.getByRole("status")).toContainText("Updated");
  expect((await read(page)).builds).toHaveLength(1);
});

async function swipeBuildsBack(page) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[{x:8,y:360}]});
    for (let i=1; i<=7; i++) {
      await cdp.send("Input.dispatchTouchEvent", {type:"touchMove",touchPoints:[{x:8+i*35,y:360}]});
      await page.waitForTimeout(20);
    }
    await cdp.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
  } finally { await cdp.detach(); }
}

test("personal phone: start with one anchor, then name the team and save only missing builds", async ({ page }) => {
  if (process.env.RIVALS_PLANNER_PREVIEWS) await page.emulateMedia({ colorScheme: "dark" });
  await openBuild(page, { personal: true, matchingBuild:true });
  const before = await read(page);
  await page.getByRole("navigation", {name:"Main navigation"}).getByRole("button", {name:"Battles",exact:true}).click();
  const card = page.getByRole("region", {name:"Competitive Teams card"});
  for (const width of [320, 393]) {
    await page.setViewportSize({width, height:780});
    expect(await card.evaluate(el => {
      const title = el.querySelector(".ct-hero-route").getBoundingClientRect();
      const tabs = el.querySelector(".ct-hero-chips").getBoundingClientRect();
      const body = el.getBoundingClientRect();
      return tabs.top - title.bottom >= 10 && body.height >= 118 &&
        el.scrollWidth <= el.clientWidth && tabs.right <= body.right;
    })).toBe(true);
  }
  for (const [pill, heading] of [["Teams, 0", "Teams"], ["Builds, 1", "Builds"]]) {
    await card.getByRole("button", {name:pill,exact:true}).click();
    await expect(page.getByRole("heading",{name:heading,exact:true})).toBeVisible();
    await expect(page.getByRole("button", {name:"Back to Battles"})).toBeVisible();
    await swipeBuildsBack(page);
    await expect(page.getByRole("heading",{name:"Battles",exact:true})).toBeVisible();
  }
  await card.getByRole("button", {name:"Competitive Teams",exact:true}).click();
  await page.getByRole("button", {name:"Teams",exact:true}).click();
  await page.getByRole("button", {name:"Back to Competitive Teams"}).click();
  await expect(page.getByRole("heading",{name:"Competitive Teams",exact:true})).toBeVisible();
  await expect(page.getByRole("button", {name:/^Ask Rotom AI/})).toHaveCount(0);
  await page.getByRole("button", {name:"Teams",exact:true}).click();
  await page.getByRole("button", {name:/^Ask Rotom AI/}).click();
  const dialog = page.getByRole("region", {name:"Rotom AI",exact:true});
  await expect(dialog.getByRole("button", {name:"Build",exact:true})).toHaveCount(0);
  await dialog.getByRole("button", {name:"Continue with ChatGPT"}).click();
  await deferFirstChoice(page, dialog);
  const planningRoster = dialog.getByRole("button", {name:"Choose Pokémon"});
  await dialog.getByRole("button", {name:"Choose Pokémon"}).click();
  const picker = page.getByRole("region", {name:"Choose Pokémon",exact:true});
  await picker.getByRole("button", {name:/Mewtwo/}).click();
  await picker.getByRole("button", {name:"Use 1 Pokémon",exact:true}).click();
  await dialog.getByRole("textbox", {name:"Your message"}).fill("Build around Mewtwo");
  await dialog.getByRole("button", {name:"Send",exact:true}).click();
  await allowSend(page);
  await expect(dialog.getByText(/speed control and a defensive partner/)).toBeVisible();
  await expect(recommendation(dialog)).toHaveCount(0);
  const one = await page.evaluate(() => window.calls.find(c => c.action === "ask").prompt);
  expect(one).toContain('"ref":"P1"');
  expect(one).not.toContain('"ref":"P2"');

  // Start another conversation to test scoped outside suggestions and the complete save workflow.
  await dialog.getByRole("button", {name:"Chat options"}).click();
  const opts = page.locator(".ai-planner").filter({has:page.getByRole("heading", {name:"Chat options",exact:true})});
  await opts.getByRole("button", {name:"New chat"}).click();
  await opts.getByRole("button", {name:"Start over"}).click();
  await dialog.getByRole("button",{name:"Chat options"}).click();
  await opts.getByRole("button",{name:"Pokémon sharing"}).click();
  await scopePermission(page).getByRole("checkbox",{name:/^My Pokémon/}).check();
  await scopePermission(page).getByRole("checkbox",{name:/^Suggested Pokémon/}).check();
  await scopePermission(page).getByRole("button",{name:"Continue",exact:true}).click();
  await planningRoster.click();
  await picker.getByRole("button", {name:"Use collection",exact:true}).click();
  const linkedRoster = await planningRoster.innerText();
  await planningRoster.click();
  await picker.getByRole("button", {name:"Clear",exact:true}).click();
  await expect(picker.getByRole("button", {name:"Use 0 Pokémon"})).toBeDisabled();
  await picker.getByRole("button", {name:"Close Pokémon picker"}).click();
  expect(await planningRoster.innerText()).toBe(linkedRoster);
  await dialog.getByRole("textbox", {name:"Your message"}).fill("Make a balanced doubles team");
  await dialog.getByRole("button", {name:"Send",exact:true}).click();
  await expect(scopePermission(page)).toHaveCount(0);
  await expect(recommendation(dialog)).toContainText("Balanced pair");
  await expect(dialog.getByText("Not owned", {exact:true})).toHaveCount(1);
  expect((await read(page)).buildTeams || []).toHaveLength(0);
  if (process.env.RIVALS_PLANNER_PREVIEWS) await page.screenshot({path:"/tmp/rivals-ask-ai-frontier-popup.png", scale:"css"});
  await dialog.getByRole("textbox", {name:"Your message"}).fill("Explain the strategy");
  await dialog.getByRole("button", {name:"Send",exact:true}).click();
  await expect(dialog.getByText("Lead with fast pressure.")).toBeVisible();
  await expect(recommendation(dialog)).toContainText("Balanced pair");
  await recommendation(dialog).click();
  await expect(reviewPlan(page).getByRole("region", {name:"Recommendation preview"})).toContainText("Ice Beam");
  if (process.env.RIVALS_PLANNER_PREVIEWS) await page.screenshot({path:"/tmp/rivals-ai-sheet-review.png", scale:"css"});
  const review = reviewPlan(page);
  await review.getByRole("textbox", {name:"Team name",exact:true}).fill("Night Shift");
  await expect(review.getByText("Mewtwo uses “Tower setup”.")).toBeVisible();
  await expect(review.getByRole("textbox", {name:/Build name for/})).toHaveCount(1);
  await review.getByRole("textbox", {name:/Build name for/}).fill("Ground cover");
  await review.getByRole("button", {name:"Save team & builds",exact:true}).click();
  await expect(dialog.getByRole("status")).toContainText("Saved “Night Shift”");
  const after = await read(page);
  expect(after.builds).toHaveLength(2);
  expect(after.builds[0]).toEqual(before.builds[0]);
  expect(after.builds[1].name).toBe("Ground cover");
  expect(after.buildTeams[0].slots.map(({pokemonId}) => pokemonId)).toEqual(["qa-0","qa-1"]);
  expect(after.buildTeams[0].slots.map(({buildId}) => buildId)).toEqual(after.builds.map(({id}) => id));
  await dialog.getByRole("button", {name:"Back to Teams"}).click();
  await expect(page.getByRole("article", {name:"Team Night Shift"})).toBeVisible();
  expect(after.teamIds).toEqual(before.teamIds);
  expect(after.party.map(mon => mon.moveIds)).toEqual(before.party.map(mon => mon.moveIds));
});

test("personal phone: a failed or stopped follow-up keeps the draft and the last good proposal", async ({ page }) => {
  await page.setViewportSize({width:375,height:667});
  await openBuild(page, { personal: true });
  await page.getByRole("navigation", {name:"Main navigation"}).getByRole("button", {name:"Battles",exact:true}).click();
  await page.getByRole("button", {name:/^Teams,/}).click();
  await page.getByRole("button", {name:/^Ask Rotom AI/}).click();
  const dialog = page.getByRole("region", {name:"Rotom AI",exact:true});
  await dialog.getByRole("button", {name:"Continue with ChatGPT"}).click();
  await deferFirstChoice(page, dialog);
  await dialog.getByRole("button", {name:"Choose Pokémon"}).click();
  await page.getByRole("region", {name:"Choose Pokémon",exact:true}).getByRole("button", {name:"Use collection",exact:true}).click();
  const input = dialog.getByRole("textbox", {name:"Your message"});
  const send = dialog.getByRole("button", {name:"Send",exact:true});
  await input.fill("Build around Mewtwo.");
  await send.click();
  await allowSend(page);
  const preview = recommendation(dialog);
  await expect(preview).toBeVisible();
  await input.fill("Transport failure");
  await send.click();
  await expect(dialog.getByRole("alert")).toContainText("Connection interrupted");
  await expect(input).toHaveValue("Transport failure");
  await expect(preview).toBeVisible();
  await input.fill("Hold for stop");
  await send.click();
  await expect(dialog.getByText("Hold for stop",{exact:true})).toBeVisible();
  await dialog.getByRole("button", {name:"Stop",exact:true}).click();
  await expect.poll(() => page.evaluate(() => window.calls.at(-1)?.action)).toBe("cancelAsk");
  await expect(input).toHaveValue("Hold for stop");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(preview).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport, "height", { value:340, configurable:true });
    Object.defineProperty(window.visualViewport, "offsetTop", { value:52, configurable:true });
    window.visualViewport.dispatchEvent(new Event("resize"));
  });
  await expect.poll(async () => (await dialog.boundingBox())?.y).toBeGreaterThanOrEqual(52);
  const close = await dialog.getByRole("button",{name:"Back to Teams"}).boundingBox();
  const composer = await input.boundingBox();
  expect(close.y).toBeGreaterThanOrEqual(52);
  expect(composer.y + composer.height).toBeLessThanOrEqual(392);
});

test("Beta AI asks each Rivals profile to connect separately on a shared device", async ({ page }) => {
  await openBuild(page, { personal: true });
  await page.getByRole("navigation", { name:"Main navigation" }).getByRole("button", { name:"Battles",exact:true }).click();
  await page.getByRole("button", { name:/^Builds,/ }).click();
  await page.getByRole("button", { name:"Ask Rotom AI about a build",exact:true }).click();
  const dialog = page.getByRole("region", { name:"Rotom AI",exact:true });
  await dialog.getByRole("button", { name:"Continue with ChatGPT" }).click();
  await deferFirstChoice(page, dialog);
  await expect(dialog.getByRole("textbox", { name:"Your message" })).toBeVisible();
  await expect(dialog.getByText("General chat",{exact:true})).toBeVisible();
  await dialog.getByRole("button", {name:"Build ideas"}).click();
  await expect(scopePermission(page).getByText(/no Pokémon or inventory details/)).toBeVisible();
  await allowSend(page);
  await expect(dialog.getByText("General advice for any Pokémon.")).toBeVisible();
  await expect(recommendation(dialog)).toHaveCount(0);
  const payload = await page.evaluate(() => window.calls.find(call => call.action === "ask"));
  expect(payload.prompt).not.toMatch(/Candidate context:|Mewtwo|availableItems/);
  const test = await page.evaluate(async () => {
    const bridge = window.webkit.messageHandlers.rivalsPersonalChatGPT;
    const a = window.calls.find(call => call.action === "connect").profile;
    const b = "online:other-test-account";
    let skippedSignIn = false;
    try {
      await bridge.postMessage({ action:"ask", profile:b, consent:true, prompt:"fixture", history:[] });
      skippedSignIn = true;
    } catch {}
    const prior = await bridge.postMessage({ action:"status", profile:a });
    const current = await bridge.postMessage({ action:"status", profile:b });
    return { skippedSignIn, prior:prior.connected, current:current.connected };
  });
  expect(test).toEqual({ skippedSignIn:false, prior:true, current:false });
  await dialog.getByRole("button", { name:"Back to Builds" }).click();
  await page.getByRole("button", { name:"Ask Rotom AI about a build",exact:true }).click();
  await expect(dialog.getByRole("button", { name:"Continue with ChatGPT" })).toBeVisible();
});


test("shows requirements and confirms a purchase inline, then saves a named build", async ({ page }) => {
  await openBuild(page, { personal:true, gear:true });
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"Battles",exact:true}).click();
  await page.getByRole("button",{name:/^Builds,/}).click();
  await page.getByRole("button",{name:"Ask Rotom AI about a build",exact:true}).click();
  const chat = page.getByRole("region",{name:"Rotom AI",exact:true});
  await chat.getByRole("button",{name:"Continue with ChatGPT"}).click();
  await deferFirstChoice(page, chat);
  await chat.getByRole("button",{name:"Choose Pokémon"}).click();
  await page.getByRole("region",{name:"Choose Pokémon",exact:true}).getByRole("button",{name:/Mewtwo/}).click();
  const input = chat.getByRole("textbox",{name:"Your message"});
  await input.fill("Ideal gear with Thunderbolt");
  await chat.getByRole("button",{name:"Send",exact:true}).click();
  await allowSend(page);
  const inChat = chat.getByRole("region",{name:"Still needed"});
  await expect(inChat).toContainText("TM research III");
  await recommendation(chat).click();
  const review = reviewPlan(page);
  const missing = review.getByRole("region",{name:"Still needed"});
  await expect(missing).toContainText("Thunderbolt");
  await expect(missing).toContainText("TM research III");
  await expect(missing).toContainText("Mystic Water");
  const draftName = review.getByRole("textbox", {name:"Build name",exact:true});
  await draftName.fill("Research draft");
  await missing.getByRole("button", {name:/View required research/}).click();
  const projects = page.getByRole("region", {name:"Required research",exact:true});
  await expect(projects.getByRole("heading", {name:"TM research III",exact:true})).toBeVisible();
  await expect(projects.getByRole("progressbar").last()).toHaveAttribute("aria-valuenow","0");
  await page.getByRole("button", {name:"Back to recommendation",exact:true}).click();
  await expect(draftName).toHaveValue("Research draft");
  await expect(missing.getByRole("button", {name:"Buy Mystic Water"})).toBeVisible();

  await expect(review.getByRole("button",{name:"Save usable version"})).toBeVisible();
  await review.getByRole("button",{name:"Keep chatting"}).click();
  await input.fill("Ideal gear for Ice support");
  await chat.getByRole("button",{name:"Send",exact:true}).click();
  await expect(recommendation(chat)).toContainText("1 to unlock");
  await inChat.getByRole("button",{name:"Buy Mystic Water",exact:true}).click();
  let confirm = inChat.getByRole("group",{name:"Confirm purchase of Mystic Water"});
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button",{name:"Cancel"}).click();
  expect((await read(page)).items.mysticwater || 0).toBe(0);
  await inChat.getByRole("button",{name:"Buy Mystic Water",exact:true}).click();
  await confirm.getByRole("button",{name:/Buy for ₽/}).click();
  await expect(inChat).toHaveCount(0);
  await chat.getByRole("button",{name:"Save new build",exact:true}).click();
  const name = review.getByRole("textbox",{name:"Build name",exact:true});
  await name.fill("  ");
  await expect(review.getByRole("button",{name:"Save build",exact:true})).toBeDisabled();
  await name.fill("Water utility");
  await review.getByRole("button",{name:"Save build",exact:true}).click();
  const saved = await read(page);
  expect(saved.builds.at(-1)).toMatchObject({name:"Water utility",item:"mysticwater",moves:["recover","icebeam"]});
  expect(saved.party[0].heldItem).toBeNull();
  expect(saved.items.mysticwater).toBe(1);
});

test("phone: Rotom AI keeps the Battles gutter, scrolls replies, and fits the composer in both orientations", async ({page}) => {
  await openBuild(page, {personal:true});
  await page.getByRole("navigation", {name:"Main navigation"}).getByRole("button", {name:"Battles",exact:true}).click();
  await page.getByRole("button", {name:/^Builds,/}).click();
  const parentBack = await page.getByRole("button", {name:/Back to (Battles|Competitive Teams)/}).boundingBox();
  await page.getByRole("button", {name:"Ask Rotom AI about a build",exact:true}).click();
  const chat = page.getByRole("region", {name:"Rotom AI",exact:true});
  const back = chat.getByRole("button", {name:"Back to Builds"});
  expect((await back.boundingBox()).x).toBeCloseTo(parentBack.x, 0);
  expect((await back.boundingBox()).y).toBeLessThanOrEqual(parentBack.y);
  await chat.getByRole("button", {name:"Continue with ChatGPT"}).click();
  await deferFirstChoice(page, chat);
  const input = chat.getByRole("textbox", {name:"Your message"});
  const send = chat.getByRole("button", {name:"Send",exact:true});
  const transcript = chat.locator(".planner-scroll");
  const long = "How should I cover my weaknesses and choose a better moveset? ".repeat(11);
  for (let i = 0; i < 3; i++) {
    await input.fill(`${i + 1}. ${long}`);
    await send.click();
    if (!i) await allowSend(page);
    await expect(chat.getByText("General advice for any Pokémon.")).toHaveCount(i + 1);
  }
  await expect.poll(() => transcript.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await transcript.evaluate(el => { el.scrollTop = 0; });
  await expect.poll(() => transcript.evaluate(el => el.scrollTop)).toBe(0);
  const before = await Promise.all([back.boundingBox(), input.boundingBox()]);
  await transcript.hover();
  await page.mouse.wheel(0, 250);
  await expect.poll(() => transcript.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  expect(await Promise.all([back.boundingBox(), input.boundingBox()])).toEqual(before);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const closed = await input.boundingBox();
  expect(closed.y + closed.height).toBeLessThanOrEqual(852);

  // A panned landscape keyboard viewport must retain both controls while the
  // conversation remains independently scrollable underneath the header.
  await page.setViewportSize({width:852,height:393});
  await page.evaluate(() => {
    document.documentElement.style.setProperty("--safe-top", "48px");
    document.documentElement.style.setProperty("--safe-bottom", "32px");
    Object.defineProperty(window.visualViewport, "height", {value:230, configurable:true});
    Object.defineProperty(window.visualViewport, "offsetTop", {value:58, configurable:true});
    window.visualViewport.dispatchEvent(new Event("resize"));
  });
  await expect(chat).toHaveAttribute("data-keyboard", "up");
  const [header, composer, sendButton] = await Promise.all([back.boundingBox(), input.boundingBox(), send.boundingBox()]);
  expect(header.y).toBeGreaterThanOrEqual(58);
  expect(header.y).toBeLessThan(80);
  expect(composer.y + composer.height).toBeLessThanOrEqual(288);
  expect(sendButton.y + sendButton.height).toBeLessThanOrEqual(288);
  await page.setViewportSize({width:393,height:852});
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport, "height", {value:852, configurable:true});
    Object.defineProperty(window.visualViewport, "offsetTop", {value:78, configurable:true});
    window.visualViewport.dispatchEvent(new Event("scroll"));
  });
  await expect(chat).toHaveAttribute("data-keyboard","down");
  await expect.poll(async () => {
    const field = await input.boundingBox();
    return field.y + field.height;
  }).toBeLessThanOrEqual(852 - 32);
  expect((await back.boundingBox()).y).toBeLessThan(78);
  await transcript.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await expect.poll(() => transcript.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
});

for (const protect of ["owned", "shop"]) test(`phone: Rotom saves Protect from the ${protect} TM without teaching it`, async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 600 });
  const id = await openBuild(page, { personal:true, protect });
  const start = await read(page);
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"Battles",exact:true}).click();
  await page.getByRole("button",{name:/^Builds,/}).click();
  await page.getByRole("button",{name:"Ask Rotom AI about a build",exact:true}).click();
  const chat = page.getByRole("region",{name:"Rotom AI",exact:true});
  await chat.getByRole("button",{name:"Continue with ChatGPT"}).click();
  await deferFirstChoice(page, chat);
  await chat.getByRole("button",{name:"Choose Pokémon"}).click();
  await page.getByRole("region",{name:"Choose Pokémon",exact:true}).getByRole("button",{name:/Altaria/}).click();
  await chat.getByRole("textbox",{name:"Your message"}).fill("Protect on Altaria");
  await chat.getByRole("button",{name:"Send",exact:true}).click();
  await allowSend(page);
  await recommendation(chat).click();
  const review = reviewPlan(page);
  const body = review.locator(".planner-scroll");
  if (protect === "shop") {
  await expect.poll(() => body.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(30);
  const point = await body.boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const x = Math.round(point.x + point.width / 2);
  const y = Math.round(point.y + point.height - 40);
  await cdp.send("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[{x,y}]});
  for (let i=1;i<=6;i++) {
    await cdp.send("Input.dispatchTouchEvent", {type:"touchMove",touchPoints:[{x,y:y-i*23}]});
  }
  await cdp.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
  await expect.poll(() => body.evaluate(el => el.scrollTop)).toBeGreaterThan(25);
  }
  if (protect === "owned") {
    const name = review.getByRole("textbox",{ name:"Build name", exact:true });
    await name.focus();
    await page.evaluate(() => {
      Object.defineProperty(window.visualViewport, "height", {value:300, configurable:true});
      window.visualViewport.dispatchEvent(new Event("resize"));
    });
    await expect(review).toHaveAttribute("data-keyboard","up");
    await expect(review.getByRole("button",{name:"Keep chatting"})).toBeHidden();
    await name.fill("Sunny support");
    await name.blur();
    await page.evaluate(() => {
      delete window.visualViewport.height;
      window.visualViewport.dispatchEvent(new Event("resize"));
    });
    await expect(review.getByRole("button",{name:"Keep chatting"})).toBeVisible();
    await expect(name).toHaveValue("Sunny support");
  }
  if (protect === "shop") {
    await review.getByRole("button",{name:"Buy TM17 Protect",exact:true}).click();
    const buy = review.getByRole("group",{name:"Confirm purchase of TM17 Protect"});
    expect((await read(page)).money).toBe(start.money);
    await buy.getByRole("button",{name:/Buy for ₽/}).click();
  } else {
    await expect(review.getByRole("button",{name:"Buy TM17 Protect",exact:true})).toHaveCount(0);
  }
  await expect(review.getByRole("button",{name:"Teach Protect",exact:true})).toHaveCount(0);
  await expect(review.getByRole("region",{name:"Still needed"})).toHaveCount(0);
  const unlocked = await read(page);
  expect(unlocked.items.tm17 || 0).toBe(1);
  expect(unlocked.money).toBe(start.money - (protect === "shop" ? 9000 : 0));
  expect(unlocked.party.find(mon => mon.id === id).moveIds).toEqual(start.party.find(mon => mon.id === id).moveIds);
  await review.getByRole("button",{name:"Save build",exact:true}).click();
  const result = await read(page);
  expect(result.builds.at(-1).moves).toContain("protect");
  expect(result.party).toEqual(unlocked.party);
});

test("phone: Rotom’s welcome fits between the compact header and message bar", async ({page}) => {
  await page.setViewportSize({width: 393, height: 852});
  if (process.env.RIVALS_PLANNER_PREVIEWS) await page.emulateMedia({ colorScheme:"dark", reducedMotion:"reduce" });
  await openBuild(page, {personal:true});
  await page.getByRole("navigation", {name:"Main navigation"}).getByRole("button",{name:"Battles",exact:true}).click();
  await page.getByRole("button",{name:/^Builds,/}).click();
  await page.getByRole("button",{name:"Ask Rotom AI about a build",exact:true}).click();
  const chat = page.getByRole("region",{name:"Rotom AI",exact:true});
  await chat.getByRole("button",{name:"Continue with ChatGPT"}).click();
  await deferFirstChoice(page, chat);
  const welcome = chat.locator(".planner-welcome");
  const choose = chat.getByRole("button",{name:"Choose Pokémon",exact:true});
  const send = chat.getByRole("button",{name:"Send",exact:true});
  const input = chat.getByRole("textbox",{name:"Your message"});
  await expect(welcome.getByRole("heading",{name:"General chat"})).toBeVisible();
  await expect(send).toBeDisabled();
  for (const [width,height] of [[320,640],[393,852],[852,393]]) {
    await page.setViewportSize({width,height});
    await expect.poll(() => chat.evaluate((panel, height) => {
      const rect = selector => panel.querySelector(selector).getBoundingClientRect();
      const body = rect(".planner-scroll"), card = rect(".planner-welcome");
      const picker = rect(".planner-context"), field = rect("textarea");
      return {
        centered: card.top + card.height / 2 > body.top + body.height * .3,
        docked: picker.top >= body.bottom - 1,
        fits: field.bottom < height,
        touchTarget: picker.height >= 44,
      };
    }, height)).toEqual({ centered: true, docked: true, fits: true, touchTarget: true });
  }
  await page.setViewportSize({width:393,height:852});
  if (process.env.RIVALS_PLANNER_PREVIEWS) {
    await expect(page.getByText("THE ADVENTURE BEGINS", {exact:true})).toHaveCount(0);
    await page.screenshot({path:"/tmp/rotom-welcome-393.png",scale:"css"});
  }
  await input.fill("What makes a good doubles team?");
  await expect(send).toBeEnabled();
  await send.click();
  await allowSend(page);
  await expect(chat.getByText("General advice for any Pokémon.")).toBeVisible();
  await expect(welcome).toHaveCount(0);
  await expect(choose).toBeVisible();
});

test("Rotom shares the roster only after consent and makes each legal option actionable", async ({page}) => {
  const id = await openBuild(page, {personal:true, boxed:true});
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"Battles",exact:true}).click();
  await page.getByRole("button",{name:/^Builds,/}).click();
  await page.getByRole("button",{name:"Ask Rotom AI about a build",exact:true}).click();
  const chat = page.getByRole("region",{name:"Rotom AI",exact:true});
  await chat.getByRole("button",{name:"Continue with ChatGPT"}).click();
  const firstChoice = scopePermission(page);
  await expect(firstChoice).toBeVisible();
  expect(await page.evaluate(() => window.calls.filter(call => call.action === "ask"))).toHaveLength(0);
  await expect(firstChoice.getByRole("checkbox",{name:/^My Pokémon/})).not.toBeChecked();
  await expect(firstChoice.getByRole("checkbox",{name:/^Suggested Pokémon/})).not.toBeChecked();
  await firstChoice.getByRole("checkbox",{name:/^My Pokémon/}).check();
  await firstChoice.getByRole("button",{name:"Continue",exact:true}).click();
  await expect(chat.getByRole("button",{name:/use party & collection/i})).toHaveCount(0);
  await chat.getByRole("textbox",{name:"Your message"}).fill("Two build choices");
  await chat.getByRole("button",{name:"Send",exact:true}).click();
  const first = chat.getByRole("button",{name:/Ice support.*Review/});
  const second = chat.getByRole("button",{name:/Fast pressure.*Review/});
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  await expect(chat.getByRole("button",{name:/Invalid option/})).toHaveCount(0);
  const prompt = await page.evaluate(() => window.calls.filter(call => call.action === "ask").at(-1).prompt);
  expect(prompt).toContain('"rosterIndex":{"party":');
  expect(prompt).toContain('"collection":["Zapdos"]');
  expect(prompt).toContain("Mewtwo");
  expect(prompt).not.toContain(id);
  await second.click();
  const review = reviewPlan(page);
  await expect(review.getByRole("textbox",{name:"Build name",exact:true})).toHaveValue("Fast pressure");
  await review.getByRole("button",{name:"Save build",exact:true}).click();
  const saved = await read(page);
  expect(saved.builds.at(-1)).toMatchObject({name:"Fast pressure",moves:["psychic","recover"],pokemonId:id});
  expect(saved.party.find(mon => mon.id === id).moveIds).toEqual(["psychic","recover"]);
  await expect(first).toBeVisible();
  await first.click();
  await expect(review.getByRole("textbox",{name:"Build name",exact:true})).toHaveValue("Ice support");
  await review.getByRole("button",{name:"Keep chatting",exact:true}).click();
  await chat.getByRole("button",{name:"Chat options"}).click();
  await page.getByRole("button",{name:"Pokémon sharing"}).click();
  await firstChoice.getByRole("checkbox",{name:/^My Pokémon/}).uncheck();
  await firstChoice.getByRole("checkbox",{name:/^Suggested Pokémon/}).check();
  await firstChoice.getByRole("button",{name:"Continue",exact:true}).click();
  await sendRotom(chat,"Future options");
  await expect(chat.getByText("Scizor", {exact:true})).toBeVisible();
  await expect(chat.getByText("Not owned",{exact:true})).toHaveCount(1);
  const onlySuggestions = await page.evaluate(() => window.calls.filter(call => call.action === "ask").at(-1));
  expect(onlySuggestions.prompt).not.toMatch(/Candidate context:|Mewtwo|Zapdos|alreadyOwnedSpecies|availableItems/);
  expect(onlySuggestions.history).toEqual([]);
  await chat.getByRole("button",{name:"Chat options"}).click();
  await page.getByRole("button",{name:"Pokémon sharing"}).click();
  await firstChoice.getByRole("checkbox",{name:/^Suggested Pokémon/}).uncheck();
  await firstChoice.getByRole("button",{name:"Continue",exact:true}).click();
  await chat.getByRole("textbox",{name:"Your message"}).fill("A general matchup question");
  await chat.getByRole("button",{name:"Send",exact:true}).click();
  await expect(chat.getByText("General advice for any Pokémon.")).toBeVisible();
  expect(await page.evaluate(() => window.calls.filter(call => call.action === "ask").at(-1).prompt)).not.toContain("Candidate context:");
});

test("Rotom team recommendation opens from its message and saves a lineup without changing the party", async ({page}) => {
  await openBuild(page,{personal:true,matchingBuild:true});
  const starting = await read(page);
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"Battles",exact:true}).click();
  await page.getByRole("button",{name:/^Teams,/}).click();
  await page.getByRole("button",{name:/^Ask Rotom AI/}).click();
  const chat = page.getByRole("region",{name:"Rotom AI",exact:true});
  await chat.getByRole("button",{name:"Continue with ChatGPT"}).click();
  await scopePermission(page).getByRole("checkbox",{name:/^My Pokémon/}).check();
  await scopePermission(page).getByRole("button",{name:"Continue",exact:true}).click();
  await chat.getByRole("textbox",{name:"Your message"}).fill("Make a balanced doubles team");
  await chat.getByRole("button",{name:"Send",exact:true}).click();
  const conversation = chat.getByRole("log",{name:"Chat messages"});
  await conversation.getByRole("button",{name:/Balanced pair.*Review/}).click();
  const review = reviewPlan(page);
  await review.getByRole("textbox",{name:"Team name",exact:true}).fill("Roster doubles");
  await expect(review.getByText("Mewtwo uses “Tower setup”.")).toBeVisible();
  await review.getByRole("button",{name:"Save team & builds",exact:true}).click();
  await expect(chat.getByRole("status")).toContainText("Saved “Roster doubles”");
  const updated = await read(page);
  expect(updated.buildTeams[0].name).toBe("Roster doubles");
  expect(updated.builds).toHaveLength(2);
  const equipped = player => player.party.map(({id,moveIds,heldItem}) => ({id,moveIds,heldItem}));
  expect(equipped(updated)).toEqual(equipped(starting));
  expect(updated.teamIds).toEqual(starting.teamIds);
});

async function openNativeRotom(page, opts) {
  await openBuild(page, opts);
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"Battles",exact:true}).click();
  await page.getByRole("button",{name:/^Builds,/}).click();
  await page.getByRole("button",{name:"Ask Rotom AI about a build",exact:true}).click();
  return page.getByRole("region",{name:"Rotom AI",exact:true});
}
async function sendRotom(chat, question) {
  await chat.getByRole("textbox",{name:"Your message"}).fill(question);
  await chat.getByRole("button",{name:"Send",exact:true}).click();
}

test("Rotom setup can choose Apple Intelligence with no ChatGPT sign-in and validates a local build before save", async ({page}) => {
  const chat = await openNativeRotom(page,{personal:true,apple:{available:true},boxed:true});
  await chat.getByRole("button",{name:"Use Apple Intelligence"}).click();
  const permission = page.getByRole("region",{name:"On-device Pokémon access"});
  await expect(permission).toBeVisible();
  await permission.getByRole("checkbox",{name:/^My Pokémon/}).check();
  await permission.getByRole("button",{name:"Continue",exact:true}).click();
  await expect(chat.getByText("Apple Intelligence · On device")).toBeVisible();
  await sendRotom(chat,"Suggest illegal moves");
  await expect(chat.getByText(/Nothing was saved/)).toBeVisible();
  await expect(recommendation(chat)).toHaveCount(0);
  await sendRotom(chat,"Make a build for Mewtwo");
  await expect(recommendation(chat)).toBeVisible();
  const before = await read(page);
  await recommendation(chat).click();
  await reviewPlan(page).getByRole("button",{name:"Save build",exact:true}).click();
  const after = await read(page);
  expect(after.builds.at(-1)).toMatchObject({name:"Local ice support",moves:["icebeam","recover"]});
  expect(after.party).toEqual(before.party);
  const {local,remote} = await page.evaluate(() => ({
    local:appleCalls.filter(call => call.action === "ask"), remote:calls.filter(call => call.action !== "status"),
  }));
  expect(remote).toEqual([]);
  expect(local).toHaveLength(2);
  expect(local[0].prompt).toContain("Mewtwo");
  expect(local[0].prompt).toContain("Zapdos");
});

test("Rotom uses an already-connected ChatGPT instead of Apple Intelligence", async ({page}) => {
  const chat = await openNativeRotom(page,{personal:true,alreadyConnected:true,apple:{available:true}});
  await expect(chat.getByRole("region",{name:"Choose a provider"})).toBeVisible();
  await chat.getByRole("button",{name:"Continue with ChatGPT"}).click();
  await scopePermission(page).getByRole("button",{name:"Continue",exact:true}).click();
  await sendRotom(chat,"Explain the strategy");
  await expect(chat.getByText("Lead with fast pressure.")).toBeVisible();
  expect(await page.evaluate(() => appleCalls.some(call => call.action === "ask"))).toBe(false);
});

test("Connecting ChatGPT from local Rotom restarts chat and asks separately before sharing", async ({page}) => {
  const chat = await openNativeRotom(page,{personal:true,apple:{available:true}});
  await chat.getByRole("button",{name:"Use Apple Intelligence"}).click();
  const permission = page.getByRole("region",{name:"On-device Pokémon access"});
  await permission.getByRole("checkbox",{name:/^My Pokémon/}).check();
  await permission.getByRole("button",{name:"Continue",exact:true}).click();
  await sendRotom(chat,"Private on-device question");
  await expect(recommendation(chat)).toBeVisible();
  await chat.getByRole("button",{name:"Chat options"}).click();
  await page.getByRole("button",{name:"Continue with ChatGPT"}).click();
  await expect(scopePermission(page).getByRole("checkbox",{name:/^My Pokémon/})).not.toBeChecked();
  await scopePermission(page).getByRole("button",{name:"Continue",exact:true}).click();
  await expect(chat.getByText("Private on-device question")).toHaveCount(0);
  await sendRotom(chat,"Explain the strategy");
  await expect(chat.getByText("Lead with fast pressure.")).toBeVisible();
  const remote = await page.evaluate(() => calls.filter(call => call.action === "ask"));
  expect(remote).toHaveLength(1);
  expect(remote[0].history).toEqual([]);
  expect(remote[0].prompt).not.toContain("Mewtwo");
});

test("Rotom can recover when Apple Intelligence finishes preparing, even without a ChatGPT bridge", async ({page}) => {
  const chat = await openNativeRotom(page,{apple:{available:false,reason:"not_ready"}});
  await expect(chat.getByText(/still getting ready/)).toBeVisible();
  await expect(chat.getByRole("textbox",{name:"Your message"})).toHaveCount(0);
  await page.evaluate(() => { window.appleState = {available:true}; });
  await chat.getByRole("button",{name:"Check again"}).click();
  await chat.getByRole("button",{name:"Use Apple Intelligence"}).click();
  await page.getByRole("region",{name:"On-device Pokémon access"}).getByRole("button",{name:"Continue",exact:true}).click();
  await sendRotom(chat,"General team question");
  await expect(chat.getByText("On-device general advice.")).toBeVisible();
});

test("Rotom header ignores app overscroll and native keyboard panning while the composer stays above the keyboard", async ({page}) => {
  const chat = await openNativeRotom(page,{personal:true,apple:{available:true},nativeViewport:true});
  await chat.getByRole("button",{name:"Use Apple Intelligence"}).click();
  await page.getByRole("region",{name:"On-device Pokémon access"}).getByRole("button",{name:"Continue",exact:true}).click();
  const title = chat.getByRole("heading",{name:"Rotom AI",exact:true});
  const input = chat.getByRole("textbox",{name:"Your message"});
  const top = (await title.boundingBox()).y;
  await page.evaluate(() => {
    document.documentElement.dataset.springing = "true";
    document.documentElement.style.setProperty("--spring-y","82px");
  });
  expect((await title.boundingBox()).y).toBe(top);
  await input.focus();
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport,"height",{value:408,configurable:true});
    Object.defineProperty(window.visualViewport,"offsetTop",{value:600,configurable:true});
    window.dispatchEvent(new CustomEvent("rivals:rotom-keyboard",{detail:{height:480,open:true}}));
  });
  expect((await title.boundingBox()).y).toBe(top);
  await expect(chat).toHaveAttribute("data-keyboard","up");
  const field = await input.boundingBox();
  expect(field.y).toBeGreaterThan(top);
  expect(field.y + field.height).toBeLessThanOrEqual(480);
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport,"height",{value:852,configurable:true});
    window.dispatchEvent(new CustomEvent("rivals:rotom-keyboard",{detail:{height:852,open:false}}));
  });
  await expect(chat).toHaveAttribute("data-keyboard","down");
  expect((await title.boundingBox()).y).toBe(top);
  await chat.getByRole("button",{name:"Back to Builds"}).click();
  expect(await page.evaluate(() => window.rotomViewportCalls)).toEqual([true,false]);
});
