// The battlefield for a double battle: two Pokémon on each side, played back from the battle's events. This is its own
// stage so single battles (BattleStage and Arena) are not touched by it.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Health, BattleText } from "./BattleStage";
import { spriteUrl } from "./sprites";
import { speciesLabel } from "../shared/game-data.js";

const pad = (list) => [list?.[0] || null, list?.[1] || null];
const upper = (mon) => String(mon?.name || mon?.species || "your Pokémon").toUpperCase();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const slotIndex = (letter) => (letter === "b" ? 1 : 0);

export default function DoublesStage({ battle, playIntro, onIntroStarted, onPresentationChange }) {
  const latest = useRef(battle);
  latest.current = battle;
  const [shown, setShown] = useState(() => (playIntro ? { self: [null, null], opponent: [null, null] } : { self: pad(battle.selfActive), opponent: pad(battle.opponentActive) }));
  const [fx, setFx] = useState({});
  const [text, setText] = useState(playIntro ? "" : `What will ${upper(battle.selfActive?.[0])} and ${upper(battle.selfActive?.[1])} do?`);
  const lastId = useRef(playIntro ? -1 : battle.events?.at(-1)?.id ?? -1);
  const playing = useRef(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  useLayoutEffect(() => {
    onPresentationChange?.(true);
    return () => onPresentationChange?.(false);
  }, []);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const put = (side, i, mon) => setShown((s) => ({ ...s, [side]: s[side].map((m, k) => (k === i ? mon : m)) }));
  const flash = async (side, i, kind, ms) => {
    setFx((f) => ({ ...f, [`${side}${i}`]: kind }));
    await wait(reduced() ? 0 : ms);
    if (mounted.current) setFx((f) => ({ ...f, [`${side}${i}`]: "" }));
  };
  // The Pokémon now standing in a slot, according to the newest state.
  const stateMon = (side, i) => (side === "self" ? latest.current.selfActive : latest.current.opponentActive)?.[i] || null;
  async function play(event) {
    const b = latest.current,
      side = event.actor === b.side ? "self" : "opponent",
      i = slotIndex(event.actorSlot),
      tSide = event.target === b.side ? "self" : "opponent",
      t = slotIndex(event.targetSlot),
      mon = shownRef.current[side][i];
    if (event.kind === "switch") {
      const species = String(event.details || "").split(",")[0];
      const now = stateMon(side, i);
      const entering = now && now.species === species ? now : { species, name: event.nick || species, level: 50, hp: 100, maxhp: 100, gender: null };
      put(side, i, entering);
      setText(side === "self" ? `Go! ${String(entering.name).toUpperCase()}!` : `${String(entering.name).toUpperCase()} was sent out!`);
      await flash(side, i, "enter", 600);
      await wait(reduced() ? 0 : 250);
    } else if (event.kind === "move") {
      setText(`${upper(mon)} used ${event.move}!`);
      await flash(side, i, "attack", 450);
    } else if (event.kind === "-damage") {
      const now = stateMon(tSide, t);
      const hit = shownRef.current[tSide][t];
      if (hit && now && now.species === hit.species) put(tSide, t, now);
      await flash(tSide, t, "hit", 450);
    } else if (event.kind === "faint") {
      const gone = shownRef.current[tSide][t];
      setText(`${upper(gone)} fainted!`);
      if (gone) put(tSide, t, { ...gone, hp: 0, fainted: true });
      await flash(tSide, t, "faint", 650);
      await wait(reduced() ? 0 : 250);
    } else if (event.kind === "message") {
      setText(event.text);
      await wait(reduced() ? 0 : 750);
    } else if (event.kind === "-miss") {
      setText(`${upper(mon)}'s attack missed!`);
      await wait(reduced() ? 0 : 600);
    } else if (event.kind === "-immune") {
      setText("It doesn't affect the target…");
      await wait(reduced() ? 0 : 600);
    } else if (event.kind === "-fail") {
      setText("But it failed!");
      await wait(reduced() ? 0 : 600);
    }
  }
  const lastEvent = battle.events?.at(-1)?.id;
  useEffect(() => {
    if (playing.current) return;
    playing.current = true;
    (async () => {
      onPresentationChange?.(true);
      if (playIntro) onIntroStarted?.();
      try {
        for (;;) {
          const queue = (latest.current.events || []).filter((e) => e.id > lastId.current);
          if (!queue.length) break;
          for (const event of queue) {
            if (!mounted.current) return;
            lastId.current = event.id;
            await play(event);
          }
        }
      } finally {
        playing.current = false;
        if (mounted.current) {
          // Catch up with the newest state; a fainted Pokémon stays on screen (empty bar) until its replacement arrives.
          setShown((s) => ({
            self: pad(latest.current.selfActive).map((m, k) => (m && !m.fainted ? m : s.self[k]?.fainted ? s.self[k] : m)),
            opponent: pad(latest.current.opponentActive).map((m, k) => (m && !m.fainted ? m : s.opponent[k]?.fainted ? s.opponent[k] : m)),
          }));
          const a = latest.current.selfActive;
          setText(latest.current.ended ? "The battle is over." : `What will ${upper(a?.[0])} and ${upper(a?.[1])} do?`);
          onPresentationChange?.(false);
        }
      }
    })();
  }, [lastEvent]);
  const sprite = (side, i) => {
    const mon = shown[side][i];
    if (!mon) return null;
    return (
      <img
        key={`${side}${i}-${mon.species}`}
        className={`doubles-sprite ${side} slot${i} ${fx[`${side}${i}`] || ""}${mon.fainted ? " is-fainted" : ""}`}
        src={spriteUrl(mon.species, { back: side === "self", shiny: mon.shiny })}
        alt={`${mon.name || mon.species}${side === "self" ? "" : " (foe)"}`}
        draggable="false"
      />
    );
  };
  return (
    <div className="battle-stage cartridge-stage doubles-stage">
      <div className="cartridge-viewport">
        <div
          className="battle-field doubles-field"
          data-environment={battle.environment?.background || "tall-grass"}
          style={{ "--battle-backdrop": `url("${import.meta.env.BASE_URL}emerald/battle/${battle.environment?.backdrop || battle.environment?.background || "tall-grass"}.png")` }}
        >
          {[0, 1].map((i) => sprite("opponent", i))}
          {[0, 1].map((i) => sprite("self", i))}
          {[1, 0].map((i) => shown.opponent[i] && (
            <div key={`ohud${i}`} className={`doubles-hud foe slot${i}`}>
              <Health mon={shown.opponent[i]} opponent />
            </div>
          ))}
          {[0, 1].map((i) => shown.self[i] && (
            <div key={`shud${i}`} className={`doubles-hud ally slot${i}`}>
              <Health mon={shown.self[i]} />
            </div>
          ))}
        </div>
        <BattleText text={text} />
      </div>
    </div>
  );
}
