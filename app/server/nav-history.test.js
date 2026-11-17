import test from "node:test";
import assert from "node:assert/strict";
import { createNavHistory } from "../shared/nav-history.js";

// Drives the trail the way the app does: `at` is the page on screen.
const walker = () => {
  const nav = createNavHistory();
  let at = "home";
  return {
    nav,
    get at() { return at; },
    go: (next, opts) => (at = nav.go(at, next, opts)),
    back: (fallback) => (at = nav.go(at, fallback, { back: true })),
  };
};
test("Back returns to the page you came from, whichever it was", () => {
  const w = walker();
  w.go("items"); assert.equal(w.back("home"), "home");
  w.go("collection", { tab: true }); w.go("pokemon-detail"); w.go("items");
  assert.equal(w.back("pokemon-detail"), "pokemon-detail");
  assert.equal(w.back("collection"), "collection");
  // The same page reached from Home goes back to Home, not to where it was last opened from.
  w.go("home", { tab: true }); w.go("pokemon-detail");
  assert.equal(w.back("collection"), "home");
});
test("a page opened from another page goes back there, through a chain", () => {
  const w = walker();
  w.go("collection", { tab: true }); w.go("eggs"); w.go("daycare"); w.go("daycare-pick");
  assert.deepEqual([w.back("daycare"), w.back("eggs"), w.back("collection")], ["daycare", "eggs", "collection"]);
  w.go("items"); w.go("mart");
  assert.equal(w.back("home"), "items");
  assert.equal(w.back("home"), "collection");
});
test("a tab press starts a fresh trail, and with no trail Back uses the page's own fallback", () => {
  const w = walker();
  w.go("items"); w.go("mart");
  w.go("explore", { tab: true });
  assert.deepEqual(w.nav.trail, []);
  assert.equal(w.back("home"), "home");
  assert.deepEqual(w.nav.trail, [], "falling back adds nothing to the trail");
});
test("going to a page already on the trail returns to it instead of stacking", () => {
  const w = walker();
  w.go("explore", { tab: true }); w.go("battle");
  assert.equal(w.go("explore"), "explore"); // a battle ending sends you to Expeditions
  assert.deepEqual(w.nav.trail, []);
  w.go("collection", { tab: true }); w.go("pokemon-detail"); w.go("items");
  w.go("pokemon-detail"); // giving an item returns to the Pokémon
  assert.deepEqual(w.nav.trail, ["collection"]);
  assert.equal(w.back("collection"), "collection");
});
test("settings pages never become their own way back", () => {
  const w = walker();
  w.go("mart", { tab: true }); w.go("account"); w.go("battle-settings");
  assert.equal(w.back("account"), "account");
  assert.equal(w.back("home"), "mart");
});
