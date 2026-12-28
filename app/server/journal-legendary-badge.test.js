import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { ensureResearch } from "../shared/research-quests.js";
import { readyLegendaryInvestigations } from "../src/quest-ready.js";

const now = Date.parse("2026-12-20T15:00:00Z");
const fixture = () => {
  const { store } = setup(), p = JSON.parse(store.getItem(GUEST_KEY)).player;
  const q = ensureResearch(p, now);
  const unlock = (id, progress={}) => {
    Object.assign(q.legends[id], { discovered:true, firstClaimed:true, progress:{visits:2, typedDefeats:5, activeClears:1, lastExpedition:null, ...progress} });
  };
  return {p,q,unlock};
};

test("Journal tracks only unlocked, uncaught legendary investigations, without changing the save", () => {
  const { p,q,unlock }=fixture();
  unlock("articuno"); unlock("zapdos"); unlock("moltres",{visits:1});
  unlock("mewtwo");
  q.legends.mewtwo.caughtCount=1;
  q.caughtLegends=["mewtwo","zapdos"];
  // This region is not open. An old quest entry must not create a ready badge.
  q.legends.rayquaza={discovered:true,firstClaimed:true,progress:{visits:2,typedDefeats:5,activeClears:1}};
  const before=structuredClone(p);
  assert.deepEqual(readyLegendaryInvestigations(p,now).map(l=>l.id),["articuno"]);
  assert.deepEqual(p,before);
});

test("The ready notification remains after a spent ticket, until a catch or eligibility change", () => {
  const {p,unlock}=fixture(); unlock("articuno");unlock("zapdos");
  p.tickets=0;
  assert.deepEqual(readyLegendaryInvestigations(p,now).map(l=>l.id),["articuno","zapdos"]);
  const caught=structuredClone(p);caught.quests.caughtLegends=["zapdos"];
  assert.deepEqual(readyLegendaryInvestigations(caught,now).map(l=>l.id),["articuno"]);
  const locked=structuredClone(p);locked.badges=locked.badges.filter(id=>id!=="soul");
  assert.deepEqual(readyLegendaryInvestigations(locked,now),[]);
});
