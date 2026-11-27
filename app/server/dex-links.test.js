import test from "node:test";
import assert from "node:assert/strict";
import { dexLinks, openDexLink } from "../src/dex-links.js";
import { catalog } from "../shared/game-data.js";

test("every species links to its PokémonDB and Serebii pages", () => {
  const urls = (name) => dexLinks(name).map((l) => l.url);
  assert.deepEqual(urls("Charizard"), ["https://pokemondb.net/pokedex/charizard", "https://www.serebii.net/pokedex-rs/006.shtml"]);
  for (const [name, slug] of [["Mr. Mime", "mr-mime"], ["Farfetch’d", "farfetchd"], ["Nidoran-F", "nidoran-f"], ["Nidoran-M", "nidoran-m"], ["Ho-Oh", "ho-oh"], ["Porygon2", "porygon2"]])
    assert.equal(urls(name)[0], `https://pokemondb.net/pokedex/${slug}`);
  for (const s of Object.values(catalog.pokemon)) assert.match(urls(s.name)[1], s.number > 386 ? /pokedex-dp\/\d{3}\.shtml$/ : /pokedex-rs\/\d{3}\.shtml$/);
});
test("a link opens through the app's in-app browser, or a new tab on the web", () => {
  const sent = [], tabs = [];
  openDexLink("https://pokemondb.net/pokedex/mew", { webkit: { messageHandlers: { rivalsBrowser: { postMessage: (u) => sent.push(u) } } }, open: () => tabs.push(1) });
  openDexLink("https://pokemondb.net/pokedex/mew", { open: (...a) => tabs.push(a) });
  assert.deepEqual(sent, ["https://pokemondb.net/pokedex/mew"]);
  assert.equal(tabs.length, 1);
});

test("Gen 4 species use Serebii's Diamond and Pearl Pokédex, which has them", () => {
  assert.equal(dexLinks("Garchomp")[1].url, "https://www.serebii.net/pokedex-dp/445.shtml");
  assert.equal(dexLinks("Mime Jr.")[0].url, "https://pokemondb.net/pokedex/mime-jr");
  assert.equal(dexLinks("Deoxys")[1].url, "https://www.serebii.net/pokedex-rs/386.shtml");
});
