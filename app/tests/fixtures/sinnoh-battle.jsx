import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import BattleStage from "../../src/BattleStage.jsx";
import DoublesStage from "../../src/DoublesStage.jsx";
import { setBattleSpriteStyle } from "../../src/sprites.js";
import "../../src/style.css";
import "../../src/modern.css";
import "../../src/atlas.css";

const params = new URLSearchParams(location.search);
const doubles = params.get("format") === "doubles";
const sinnoh = params.get("theme") !== "emerald";
const backdrop = params.get("backdrop") || "plain-day";
const mon = (id, species, attrs = {}) => ({ id, name: species, species, level: 32, hp: 61, maxhp: 91, ...attrs });
const self = mon("a", "Infernape", { name: "Trailblazer Prime", level: 100, gender: "M", shiny: true });
const opponent = mon("c", "Luxio", { hp: 11, maxhp: 92, status: "par", gender: "F" });
const base = {
  kind: "practice", turn: 2, side: "p1", events: [], self, opponent,
  environment: { background: "tall-grass", ...(sinnoh ? { theme: "sinnoh", backdrop: `sinnoh/${backdrop}` } : {}) },
  selfActive: [self, mon("b", "Pikachu", { status: "brn" })],
  opponentActive: [opponent, mon("d", "Staravia", { status: "slp" })],
};
setBattleSpriteStyle(sinnoh ? "gen4" : "gen3");
localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ textSpeed: "instant", battleSpeed: 1 }));

function Fixture() {
  const [battle, setBattle] = useState(base);
  const [presenting, setPresenting] = useState(false);
  window.playHit = () => setBattle(old => ({
    ...old,
    opponent: { ...old.opponent, hp: 4 },
    events: [{ id: 1, kind: "move", actor: "p1", target: "p2", move: "Ember" },
      { id: 2, kind: "-damage", actor: "p2", target: "p2", hpAfter: 4, maxhpAfter: 92 }],
  }));
  return <div className="app page-battle has-battle"><div className="main-shell">
    <main data-presenting={presenting}>
      <div className="battle-layout">
        {doubles
          ? <DoublesStage battle={battle} onPresentationChange={setPresenting} />
          : <BattleStage battle={battle} onPresentationChange={setPresenting} caughtSpecies={["luxio"]} />}
        <section className="battle-controls panel" aria-label="Battle commands">
          <button type="button">Fight</button><button type="button">Bag</button>
          <button type="button">Pokémon</button><button type="button">Run</button>
        </section>
      </div>
    </main>
  </div></div>;
}
createRoot(document.querySelector("#root")).render(<Fixture />);
