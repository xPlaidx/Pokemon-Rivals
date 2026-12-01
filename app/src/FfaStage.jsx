// The battlefield for a three-way battle (1v1v1): you at the bottom, the two other trainers across the top, each with a name
// tag so "which foe?" is never a guess. Played back from the battle's events, one line at a time, like the other stages.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Health, BattleText } from "./BattleStage";
import { BattleThemeContext } from "./CartridgeBattleArt";
import { Sprite } from "./art";
import { textHoldMs } from "./battle-text-timing";
import { useGamePreferences } from "./game-preferences";
import { visualEnvironment } from "./visual-assets";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const dwell = (text, ms) => wait(Math.max(reduced() ? 0 : ms, textHoldMs(text, reduced())));
const upper = (mon) => String(mon?.name || mon?.species || "Pokémon").toUpperCase();

// The seats as the screen draws them: you first, then the other two in seat order.
export const orderSeats = (battle) => {
  const seats = battle.seats || [];
  const me = seats.find((s) => s.self);
  return { me, others: seats.filter((s) => !s.self) };
};
const snapshotSeats = (battle) => Object.fromEntries((battle.seats || []).map((s) => [s.side, { ...s }]));

export default function FfaStage({ battle, playIntro, onIntroStarted, onPresentationChange }) {
  const [prefs] = useGamePreferences();
  battle = { ...battle, environment: visualEnvironment(battle.environment, prefs.visualStyle) };
  const latest = useRef(battle);
  latest.current = battle;
  const [shown, setShown] = useState(() => snapshotSeats(playIntro ? { seats: (battle.seats || []).map((s) => ({ ...s, active: null })) } : battle));
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const [text, setText] = useState(playIntro ? "" : prompt(battle));
  const lastId = useRef(playIntro ? -1 : battle.events?.at(-1)?.id ?? -1);
  const playing = useRef(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  useLayoutEffect(() => {
    onPresentationChange?.(true);
    return () => onPresentationChange?.(false);
  }, []);
  const patch = (side, fn) => setShown((s) => ({ ...s, [side]: { ...s[side], active: s[side]?.active ? fn(s[side].active) : s[side]?.active } }));
  const trainerOf = (side) => shownRef.current[side]?.trainer || "A trainer";

  async function play(event) {
    const b = latest.current;
    const actor = shownRef.current[event.actor]?.active;
    if (event.kind === "switch") {
      const species = String(event.details || "").split(",")[0];
      const now = latest.current.seats.find((s) => s.side === event.actor)?.active;
      const mon = now && now.species === species ? { ...now } : { species, name: event.nick || species, level: 50, hp: 100, maxhp: 100, gender: null };
      if (event.hpAfter != null) {
        mon.hp = event.hpAfter;
        mon.maxhp = event.maxhpAfter || mon.maxhp;
      }
      setShown((s) => ({ ...s, [event.actor]: { ...s[event.actor], active: mon } }));
      const line = event.actor === b.side ? `Go! ${upper(mon)}!` : `${trainerOf(event.actor)} sent out ${upper(mon)}!`;
      setText(line);
      await dwell(line, 850);
    } else if (event.kind === "move") {
      const line = `${trainerOf(event.actor)}'s ${upper(actor)} used ${event.move}!`;
      setText(line);
      await dwell(line, 800);
    } else if (event.kind === "-damage") {
      if (event.residual && event.residualText) {
        setText(event.residualText);
        await dwell(event.residualText, 600);
      }
      if (event.hpAfter != null) patch(event.target, (m) => ({ ...m, hp: event.hpAfter, maxhp: m.maxhp || event.maxhpAfter }));
      await wait(reduced() ? 0 : 450);
    } else if (event.kind === "faint") {
      const gone = shownRef.current[event.actor]?.active;
      const line = `${trainerOf(event.actor)}'s ${upper(gone)} fainted!`;
      setText(line);
      patch(event.actor, (m) => ({ ...m, hp: 0, fainted: true }));
      await dwell(line, 900);
    } else if (event.kind === "message" || event.kind === "sub") {
      const line = event.text;
      if (line) {
        setText(line);
        await dwell(line, 750);
      }
    } else if (event.kind === "-miss") {
      const line = `${upper(actor)}'s attack missed!`;
      setText(line);
      await dwell(line, 600);
    } else if (event.kind === "-immune") {
      setText("It doesn't affect the target…");
      await dwell("It doesn't affect the target…", 600);
    } else if (event.kind === "-fail") {
      setText("But it failed!");
      await dwell("But it failed!", 600);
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
          // Catch up with the newest state (a fainted Pokémon stays until its replacement arrives).
          setShown((s) => Object.fromEntries((latest.current.seats || []).map((n) => [n.side, { ...n, active: n.active || (s[n.side]?.active?.fainted ? s[n.side].active : null) }])));
          setText(latest.current.ended ? "The battle is over." : latest.current.eliminated ? "You are out. Watch the others finish." : prompt(latest.current));
          onPresentationChange?.(false);
        }
      }
    })();
  }, [lastEvent]);

  const { me, others } = orderSeats(battle);
  const theme = battle.environment?.theme || null;
  const seatView = (seat, cls) => {
    const s = shown[seat.side] || seat;
    const mon = s.active;
    return (
      <div key={seat.side} className={`ffa-seat ${cls}${seat.out ? " is-out" : ""}`} data-side={seat.side}>
        <div className="ffa-name">
          <b>{seat.trainer}</b>
          {seat.self && <i>you</i>}
          {seat.ai && <i>AI</i>}
          {seat.focused && !seat.out && <i className="ffa-focus" title="Both opponents hit this trainer last turn: it takes less damage this turn">−17%</i>}
          {seat.out && <i className="ffa-outtag">OUT</i>}
          <span className="ffa-balls" aria-label={`${seat.balls.filter((x) => x === "ok").length} Pokémon left`}>
            {seat.balls.map((x, i) => <u key={i} className={x} />)}
          </span>
        </div>
        {mon && (
          <>
            <div className={`ffa-sprite${mon.fainted ? " is-fainted" : ""}`}>
              <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={seat.self ? 112 : 88} back={seat.self} />
            </div>
            <div className="ffa-hud">
              <Health mon={mon} opponent={!seat.self} doubles />
            </div>
          </>
        )}
      </div>
    );
  };
  return (
    <BattleThemeContext.Provider value={theme}>
      <div className="battle-stage cartridge-stage ffa-stage" data-theme-doubles={theme || undefined}>
        <div className="cartridge-viewport">
          <div
            className="battle-field ffa-field"
            data-environment={battle.environment?.background || "tall-grass"}
            style={{ "--battle-backdrop": `url("${import.meta.env.BASE_URL}emerald/battle/${battle.environment?.backdrop || battle.environment?.background || "tall-grass"}.png")` }}
          >
            {others[0] && seatView(others[0], "foe0")}
            {others[1] && seatView(others[1], "foe1")}
            {me && seatView(me, "mine")}
          </div>
          <BattleText text={text} />
        </div>
      </div>
    </BattleThemeContext.Provider>
  );
}
const prompt = (b) => (b.request?.forceSwitch ? "Choose your next\nPOKéMON." : `What will ${upper((b.seats || []).find((s) => s.self)?.active)} do?`);
