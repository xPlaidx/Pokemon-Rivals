import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import Phaser from "phaser";
import Arena from "../../src/Arena.jsx";
import DoublesArena from "../../src/DoublesArena.jsx";
import FfaArena from "../../src/FfaArena.jsx";
import { setBattleSpriteStyle } from "../../src/sprites.js";
import "../../src/style.css";

const format = new URLSearchParams(location.search).get("format");
const fighter = (species, gender = "M", shiny = false) => ({
  id: species,
  species,
  name: species,
  gender,
  shiny,
  hp: 50,
  maxhp: 50,
  level: 15,
});
const initial = {
  kind: "practice",
  turn: 2,
  events: [],
  opponent: fighter("Pikachu"),
  self: fighter("Pikachu"),
  environment: { background: "tall-grass" },
};
const noop = () => {};
let field;
const moveSprites = [];
const factorySprite = Phaser.GameObjects.GameObjectFactory.prototype.sprite;
Phaser.GameObjects.GameObjectFactory.prototype.sprite = function (x, y, key, frame) {
  const sprite = factorySprite.call(this, x, y, key, frame);
  if (key === "mv") moveSprites.push(frame);
  return sprite;
};
window.moveSprites = moveSprites;
// Read the rendered Phaser images without adding a test hook to the game.
const setTexture = Phaser.GameObjects.Image.prototype.setTexture;
Phaser.GameObjects.Image.prototype.setTexture = function (key, ...args) {
  if (/^gen[34]/.test(key)) field = this.scene;
  return setTexture.call(this, key, ...args);
};
window.fighterSizes = () =>
  Object.fromEntries(
    Object.entries(field?.fighters || {}).map(([slot, sprite]) => [
      slot,
      {
        key: sprite.texture.key,
        width: sprite.displayWidth,
        height: sprite.displayHeight,
        visible: sprite.visible,
      },
    ]),
  );

function Audit() {
  const [battle, setBattle] = useState(initial);
  const [busy, setBusy] = useState(false);
  const api = useRef();
  useEffect(() => {
    window.playMove = (move, outcome) => setBattle(old => {
      const id = (old.events.at(-1)?.id ?? 0) + 1;
      return { ...old, events: [...old.events,
        { id, kind: "move", actor: "p1", target: "p2", move },
        outcome === "hit"
          ? { id: id + 1, kind: "-damage", target: "p2", hpAfter: 30, maxhpAfter: 50 }
          : { id: id + 1, kind: outcome, actor: "p1", target: "p2" },
      ] };
    });
    window.sendOut = async (side, species, shiny = false) => {
      const next = fighter(species, side === "opponent" ? "F" : "M", shiny);
      if (format === "doubles") return api.current.sendOut(side, 0, next);
      if (format === "multi")
        return api.current.sendOut(side === "self" ? "mine" : "foe0", next);
      setBattle((old) => ({
        ...old,
        [side]: next,
        events: [
          ...old.events,
          {
            id: old.events.length + 1,
            kind: "switch",
            actor: side === "self" ? "p1" : "p2",
          },
        ],
      }));
    };
  }, []);
  return (
    <main data-presenting={busy} style={{ width: "100%", height: 320 }}>
      {format === "doubles" ? (
        <DoublesArena ref={api} battle={battle} />
      ) : format === "multi" ? (
        <FfaArena ref={api} battle={battle} />
      ) : (
        <Arena
          battle={battle}
          playIntro={false}
          onMessage={noop}
          onImpact={noop}
          onPresentationChange={setBusy}
        />
      )}
    </main>
  );
}
setBattleSpriteStyle("gen3");
localStorage.setItem(
  "rivals.game-preferences.v1",
  JSON.stringify({ textSpeed: "instant", battleSpeed: "fast" }),
);
createRoot(document.getElementById("root")).render(<Audit />);
