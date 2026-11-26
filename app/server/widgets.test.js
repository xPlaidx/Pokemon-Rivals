import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, mkdtempSync, mkdirSync, cpSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { addEgg, incubateEgg, DAY_MS } from "../shared/eggs.js";
import { widgetSnapshot, syncWidgets } from "../src/widgets.js";

const now = Date.now();
const player = () => ({
  name: "WidgetQA", regionsOpen: [], pokedex: { seen: [], caught: [] }, tickets: 2,
  party: [{ id: "a", species: "Pikachu", level: 12, xp: 0, growthVersion: 1, shiny: true }, { id: "b", species: "Nidoran-F", level: 7, xp: 0, nickname: "Nia" }],
  teamIds: ["a", "b"],
});
const bundled = (path) => existsSync(fileURLToPath(new URL(`../public/${path}`, import.meta.url)));

test("the widget summary shows incubators without revealing what is inside an egg", () => {
  const p = player();
  const egg = addEgg(p, { species: "Squirtle", exactSpecies: true, tier: "rare", now });
  addEgg(p, { species: "Pidgey", tier: "common", now });
  incubateEgg(p, egg.id, now);
  const s = widgetSnapshot(p, now);
  assert.equal(s.eggs.waiting, 1);
  assert.equal(s.eggs.incubators.length, 1);
  const [slot] = s.eggs.incubators;
  assert.equal(slot.image, "emerald/eggs/tall-egg-rare.png");
  assert.equal(slot.readyAt, now + egg.needMs);
  assert.equal(slot.startedAt, now);
  assert.doesNotMatch(JSON.stringify(s.eggs), /squirtle|pidgey/i);
  assert.deepEqual(widgetSnapshot(p, now + DAY_MS), s, "time passing alone does not change the summary");
});

test("the widget summary covers the partner and each expedition state, with pictures the app ships", () => {
  const p = player();
  let s = widgetSnapshot(p, now);
  assert.equal(s.partner.name, "Pikachu");
  assert.equal(s.partner.shiny, true);
  assert.equal(s.partner.team[0].name, "Nia");
  assert.equal(s.expedition.state, "none");
  assert.equal(s.expedition.tickets, 2);
  p.idleExpedition = { region: "route-1", startedAt: now, endsAt: now + 3600000, team: [p.party[1]] };
  s = widgetSnapshot(p, now);
  assert.equal(s.expedition.state, "out");
  assert.equal(s.expedition.area, "Route 1");
  assert.equal(s.expedition.team.length, 1);
  assert.ok(s.images.length >= 2);
  for (const path of s.images) assert.ok(bundled(path), path);
  delete p.idleExpedition;
  p.idleSummary = { region: "route-1", acknowledged: false };
  assert.equal(widgetSnapshot(p, now).expedition.state, "returned");
  for (const tier of ["", "-uncommon", "-rare", "-legendary"]) assert.ok(bundled(`emerald/eggs/tall-egg${tier}.png`));
  assert.ok(bundled("art/special-eggs/tall-egg.png"));
});

test("the phone is only sent a summary when it changes, and is cleared on sign-out", () => {
  const sent = [];
  const bridge = { postMessage: (m) => sent.push(m) };
  assert.equal(syncWidgets(null, bridge), false);
  const p = player();
  assert.equal(syncWidgets(p, bridge), true);
  assert.equal(syncWidgets(p, bridge), false);
  p.party[0].level = 13;
  assert.equal(syncWidgets(p, bridge), true);
  assert.equal(syncWidgets(null, bridge), true);
  assert.equal(sent.at(-1).signedIn, false);
  assert.equal(sent.length, 3);
});

test("a release can include the widgets, or leave them out until their signing profiles exist", () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const files = ["ios/App/App.xcodeproj/project.pbxproj", "ios/App/App/App.entitlements", "ios/App/export-options.plist"];
  const run = (mode) => {
    const dir = mkdtempSync(join(tmpdir(), "rivals-widgets-"));
    for (const f of files) {
      mkdirSync(dirname(join(dir, f)), { recursive: true });
      cpSync(join(root, f), join(dir, f));
    }
    execFileSync(process.execPath, [join(root, "scripts/widgets-release.mjs"), dir, mode]);
    const [project, entitlements, options] = files.map((f) => readFileSync(join(dir, f), "utf8"));
    rmSync(dir, { recursive: true, force: true });
    return { project, entitlements, options };
  };
  const off = run("off");
  assert.doesNotMatch(off.entitlements, /application-groups/);
  assert.match(off.entitlements, /aps-environment/);
  assert.doesNotMatch(off.project, /Embed Foundation Extensions \*\/,\n\t+\);\n\t+buildRules/);
  assert.doesNotMatch(off.project, /PBXTargetDependency \*\/,\n/);
  assert.doesNotMatch(off.options, /widgets/);
  const on = run("on");
  assert.match(on.options, /dev\.rivals\.prototype\.widgets<\/key><string>Pokemon Rivals Widgets/);
  assert.match(on.entitlements, /group\.dev\.rivals\.prototype/);
});
