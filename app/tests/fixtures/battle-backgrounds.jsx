import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import BattleStage from "../../src/BattleStage.jsx";
import { loadArt } from "../../src/CartridgeBattleArt.jsx";
import "../../src/style.css";
import "../../src/modern.css";
import "../../src/atlas.css";
const cases = ["tall-grass", "water", "sand", "rock", "cave", "building", "underwater",
  ...["tall-grass", "water", "sand", "rock", "cave", "building"].flatMap(b => ["day", "twilight", "night"].map(p => `johto/${b}-${p}`))];
const noop = () => {};
function Audit() {
  const [backdrop, setBackdrop] = useState("sand");
  const johto = backdrop.startsWith("johto/"), background = backdrop.replace("johto/", "").replace(/-(day|twilight|night)$/, "");
  const battle = { kind: "wild", turn: 1, events: [], opponentBalls: ["ok"],
    self: { id: "self", species: "Pikachu", name: "Pikachu", level: 50, hp: 100, maxhp: 100, gender: "M" },
    opponent: { id: "foe", species: "Tentacool", name: "Tentacool", level: 50, hp: 100, maxhp: 100, gender: "F" },
    environment: { background, backdrop, ...(johto ? { theme: "johto" } : {}) } };
  return <main style={{ padding: 16, maxWidth: 752, margin: "auto" }}>
    <label>Background <select aria-label="Background" value={backdrop} onChange={e => setBackdrop(e.target.value)}>
      {cases.map(c => <option key={c}>{c}</option>)}
    </select></label>
    <BattleStage key={backdrop} battle={battle} playIntro={false} onPresentationChange={noop} />
  </main>;
}
Promise.all([loadArt(), loadArt("johto")]).then(() => createRoot(document.getElementById("root")).render(<Audit />));
