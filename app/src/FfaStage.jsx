// The battlefield for a three-way battle (1v1v1): the two other trainers side by side across the top, each on a platform of its
// own with a name tag and an HP card above its Pokémon so "which foe?" is never a guess, and you at the bottom. Played back from
// the battle's events like the double-battle stage, with the same cartridge move animations (see FfaArena).
import React, { lazy, Suspense, useEffect, useMemo, useLayoutEffect, useRef, useState } from "react";
import { markFaintedBall, applyHudStatus, reconcileHudSnapshot } from "./battle-hud.js";
import { Health, BallRow, BattleText } from "./BattleStage";
import { BattleThemeContext } from "./CartridgeBattleArt";
import { textHoldMs, pauseMs } from "./battle-text-timing";
import { gamePreferences, useGamePreferences } from "./game-preferences";
import { spriteName } from "./sprites";
import { trace } from "./battle-trace";
import { visualEnvironment } from "./visual-assets";
import { useBattleMusic, endMusic } from "./battle-fx";

// Phaser is heavy: the field loads on its own, like the single-battle arena.
const FfaArena = lazy(() => import("./FfaArena"));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const dwell = (text, ms) => wait(Math.max(reduced() ? 0 : pauseMs(ms), textHoldMs(text, reduced())));
const upper = (mon) => String(mon?.name || mon?.species || "Pokémon").toUpperCase();
// Moves that are aimed at one chosen Pokémon: only these say who they were used on.
const SINGLE_TARGET = ["normal", "any", "randomNormal", "adjacentFoe"];
export const aimedLine = (who, move, targetName) => `${who} used ${move}${targetName ? ` on ${String(targetName).toUpperCase()}` : ""}!`;

// The seats as the screen draws them: you first, then the other two in seat order.
export const orderSeats = (battle) => {
  const seats = battle.seats || [];
  const me = seats.find((s) => s.self);
  return { me, others: seats.filter((s) => !s.self) };
};
const snapshotSeats = (battle) => Object.fromEntries((battle.seats || []).map((s) => [s.side, { ...s }]));

// Milliseconds the HP bar needs to drain from `from` to `to` (it moves one step per video frame; see useDisplayedHp).
const drainMs = (from, to, max) => {
  const change = Math.abs((from ?? 0) - (to ?? 0));
  if (!change || reduced()) return 0;
  const frames = max < 48 ? (change * 48) / max : change;
  return Math.min(3500, (frames / 59.7275) * 1000) / (gamePreferences().battleSpeed || 1);
};
// Where each seat stands on the field: you at the bottom, the other two across the top in seat order.
export const spotOf = (battle, side) => {
  const { me, others } = orderSeats(battle);
  if (me?.side === side) return "mine";
  const i = others.findIndex((s) => s.side === side);
  return i === 0 ? "foe0" : i === 1 ? "foe1" : null;
};

export default function FfaStage({ battle, playIntro, onIntroStarted, onPresentationChange, avatarOf = null, actionMessage = "" }) {
  const [prefs] = useGamePreferences();
  const reconciled = useMemo(() => reconcileHudSnapshot(battle), [battle]);
  battle = { ...reconciled, environment: visualEnvironment(battle.environment || {}, prefs.visualStyle) };
  useBattleMusic(battle);
  const latest = useRef(battle);
  latest.current = battle;
  const [shown, setShown] = useState(() => snapshotSeats(playIntro ? { seats: (battle.seats || []).map((s) => ({ ...s, active: null })) } : battle));
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const [text, setText] = useState(playIntro ? "" : prompt(battle));
  const lastId = useRef(playIntro ? -1 : battle.events?.at(-1)?.id ?? -1);
  const playing = useRef(false);
  const mounted = useRef(true);
  const arena = useRef(null);
  const multi = useRef(null);
  // Each trainer stands over its own Pokémon: you at the bottom, the other two across the top.
  const trainers = useRef(null);
  if (!trainers.current)
    trainers.current = {
      intro: !!playIntro,
      list: (battle.seats || []).map((s) => ({ id: s.side, back: !!s.self, avatar: avatarOf?.(s.trainer), spots: [spotOf(battle, s.side)] })).filter((d) => d.spots[0]),
    };
  useEffect(() => () => { mounted.current = false; }, []);
  useLayoutEffect(() => {
    onPresentationChange?.(true);
    return () => onPresentationChange?.(false);
  }, []);
  // Calls the field (a puppet that draws sprites and plays the move animations); waits while it is still loading.
  const field = async (name, ...args) => {
    for (let i = 0; i < 80 && !arena.current && mounted.current; i++) await wait(100);
    return arena.current?.[name]?.(...args);
  };
  // What the field should be showing for the newest state: each spot's Pokémon (nothing for a seat that is out).
  const fieldState = (b) => Object.fromEntries((b.seats || []).map((s) => [spotOf(b, s.side), s.active]).filter(([spot]) => spot));
  const patch = (side, fn) => setShown((s) => ({ ...s, [side]: { ...s[side], active: s[side]?.active ? fn(s[side].active) : s[side]?.active } }));
  // The side whose Pokémon the move being played is aimed at (it gets a red marker on its HP card until the move is over).
  const [aimedAt, setAimedAt] = useState(null);
  const trainerOf = (side) => shownRef.current[side]?.trainer || "A trainer";

  async function play(event, upcoming = []) {
    const b = latest.current;
    const actor = shownRef.current[event.actor]?.active;
    const spot = spotOf(b, event.actor);
    if (["move", "switch", "faint"].includes(event.kind)) setAimedAt(null);
    if (event.kind === "switch") {
      const species = String(event.details || "").split(",")[0];
      const now = latest.current.seats.find((s) => s.side === event.actor)?.active;
      // The log says whether it is shiny ("Species, L50, M, shiny"), so a Pokémon the state no longer holds still sparkles.
      const shiny = /(^|,)\s*shiny\s*(,|$)/i.test(event.details || "");
      const mon = now && spriteName(now) === species ? { ...now, shiny: now.shiny || shiny } : { species, name: event.nick || species, level: 50, hp: 100, maxhp: 100, gender: null, shiny };
      if(event.statusAfter!==undefined)mon.status=event.statusAfter;
      if (event.hpAfter != null) {
        mon.hp = event.hpAfter;
        mon.maxhp = event.maxhpAfter || mon.maxhp;
      }
      setShown((s) => ({ ...s, [event.actor]: { ...s[event.actor], active: mon } }));
      const line = event.actor === b.side ? `Go! ${upper(mon)}!` : `${trainerOf(event.actor)} sent out ${upper(mon)}!`;
      setText(line);
      await Promise.all([spot ? field("sendOut", spot, mon) : null, dwell(line, 850)]);
    } else if (event.kind === "move") {
      // What follows this move (up to the next move, switch or faint) says who it hit or whether it missed.
      const after = [];
      for (const v of upcoming) {
        if (["move", "switch", "faint"].includes(v.kind)) break;
        after.push(v);
      }
      const hits = after.filter((v) => v.kind === "-damage" && !v.residual);
      const struck = [...new Set(hits.map((v) => v.target))];
      const failure = after.some((v) => ["-miss", "-immune", "-fail"].includes(v.kind));
      const absorbed = !struck.length && after.some((v) => v.kind === "sub" && v.phase !== "start");
      // The move that makes the doll: the doll drops in as its animation.
      const dollDrop = after.some((v) => v.kind === "sub" && v.phase === "start" && v.actor === event.actor);
      const miss = failure && !struck.length && !absorbed && !dollDrop;
      // It flies at the trainer it was aimed at; a move that hits both opponents starts on the first it hit and plays again on the other.
      const aimed = event.sequentialSpread ? struck[0] || event.target : struck.includes(event.target) ? event.target : struck[0] || event.target;
      const tSpot = spotOf(b, aimed) || spot;
      // A move aimed at one other Pokémon names it ("used Flamethrower on SQUIRTLE!") and marks its HP card. A move that is used on
      // the user, hits every foe or is not aimed at anyone keeps the plain wording. When the aimed Pokémon fainted first, `aimed` is
      // the one the move really went to.
      const single = SINGLE_TARGET.includes(event.targetType) && aimed && aimed !== event.actor && spotOf(b, aimed);
      const victim = single ? shownRef.current[aimed]?.active : null;
      const sameName = (m) => m && victim && m !== victim && upper(m) === upper(victim);
      const crowded = single && (Object.values(shownRef.current).some((x) => sameName(x?.active)));
      const targetName = single ? (crowded ? `${trainerOf(aimed)}'s ${upper(victim)}` : victim ? upper(victim) : event.targetName) : null;
      const who = `${trainerOf(event.actor)}'s ${upper(actor)}`;
      const line = event.delayed ? `${who} took the ${event.move} attack!` : event.bideRelease ? `${who} unleashed its Bide!` : aimedLine(who, event.move, targetName);
      setText(line);
      if (single) setAimedAt(aimed);
      const info = { spot, tSpot, move: event.move, preparing: event.preparing, damage: struck.length > 0 || absorbed, miss, dollDrop };
      const done = new Set(struck.length || !miss ? [aimed] : []);
      multi.current = { info, line, done, counts: Object.fromEntries(struck.map((t) => [t, hits.filter((v) => v.target === t).length])), seen: {} };
      await Promise.all([event.still && !event.preparing && !info.damage && !dollDrop ? null : field("move", info), dwell(line, 450)]);
    } else if (event.kind === "-damage") {
      const side = event.target,
        tSpot = spotOf(b, side),
        hit = shownRef.current[side]?.active,
        now = latest.current.seats.find((s) => s.side === side)?.active;
      // Poison, a sandstorm or recoil say what hurt the Pokémon before its bar drops.
      if (event.residual && event.residualText) {
        setText(event.residualText);
        await dwell(event.residualText, 600);
      }
      const m = multi.current;
      if (m && !event.residual && tSpot) {
        if (!m.done.has(side)) {
          // The second opponent of a spread move: the animation plays on it too before its bar drops.
          m.done.add(side);
          if(m.resumeText){setText(m.line);m.resumeText=false;}
          await field("move", { ...m.info, tSpot, damage: true, miss: false });
        } else if ((m.seen[side] || 0) > 0 && (m.counts[side] || 0) > 1) {
          // A move that hit the same Pokémon several times plays once for each hit.
          if(m.resumeText){setText(m.line);m.resumeText=false;}
          await field("move", { ...m.info, tSpot, damage: true, miss: false });
        }
        m.seen[side] = (m.seen[side] || 0) + 1;
      }
      const to = hit && event.hpAfter != null ? event.hpAfter : hit && now && spriteName(now) === spriteName(hit) ? now.hp : null;
      trace("hit", { side, from: hit?.hp, to });
      if (to != null) patch(side, (m2) => ({ ...m2, hp: to, maxhp: m2.maxhp || event.maxhpAfter }));
      await Promise.all([event.residual && tSpot ? field("hit", tSpot) : null, wait(to != null ? drainMs(hit.hp, to, hit.maxhp || event.maxhpAfter || 100) + pauseMs(150) : 0)]);
    } else if (event.kind === "-heal") {
      const side = event.target, hit = shownRef.current[side]?.active;
      if (hit && event.hpAfter != null) {
        trace("heal", { side, from: hit.hp, to: event.hpAfter });
        patch(side, (m) => ({ ...m, hp: event.hpAfter }));
        await wait(Math.max(pauseMs(250), drainMs(hit.hp, event.hpAfter, hit.maxhp || event.maxhpAfter || 100) + pauseMs(400)));
      }
    } else if (event.kind === "faint") {
      const gone = shownRef.current[event.actor]?.active;
      const line = `${trainerOf(event.actor)}'s ${upper(gone)} fainted!`;
      setText(line);
      patch(event.actor, (m) => ({ ...m, hp: 0, fainted: true }));
      await Promise.all([spot ? field("faint", spot) : null, dwell(line, 900)]);
      setShown(old => {
        const seat = old[event.actor], balls = markFaintedBall(seat?.balls);
        return seat ? { ...old, [event.actor]: { ...seat, balls, out: !!balls?.length && balls.every(v => v === "fainted") } } : old;
      });
    } else if (event.kind === "form") {
      // Castform: the Pokémon flashes white while "transformed!" is said.
      const line = `${trainerOf(event.actor)}'s ${upper(actor)} transformed!`;
      setText(line);
      await Promise.all([spot ? field("transform", spot) : null, dwell(line, 650)]);
    } else if (event.kind === "sub") {
      // The doll dropped in with the move's animation; here it is announced, takes hits, and breaks.
      if (event.text) setText(event.text);
      await Promise.all([spot ? field("doll", spot, event.phase) : null, event.text ? dwell(event.text, 750) : null]);
    } else if (event.kind === "message") {
      if(event.statusChange)patch(event.statusChange.side,m=>applyHudStatus(m,event.statusChange));
      if(event.itemActivation && multi.current && !event.itemActivation.preDamage)multi.current.resumeText=true;
      if (event.text) {
        setText(event.text);
        await dwell(event.text, 750);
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
  useEffect(()=>{
    if(playing.current||(lastEvent!=null&&lastEvent>lastId.current))return;
    setShown(s=>Object.fromEntries((battle.seats||[]).map(n=>[n.side,{...n,active:n.active||(s[n.side]?.active?.fainted?s[n.side].active:null)}])));
  },[battle.seats,lastEvent]);
  useEffect(() => {
    if (playing.current) return;
    playing.current = true;
    (async () => {
      onPresentationChange?.(true);
      if (playIntro) onIntroStarted?.();
      try {
        for (;;) {
          const queue = (latest.current.events || []).filter((e) => e.id > lastId.current);
          if (!queue.length) {
            await field("sync", fieldState(latest.current));
            if (!mounted.current) return;
            if ((latest.current.events?.at(-1)?.id ?? -1) > lastId.current) continue;
            break;
          }
          for (const [n, event] of queue.entries()) {
            if (!mounted.current) return;
            lastId.current = event.id;
            await play(event, queue.slice(n + 1));
          }
        }
      } finally {
        playing.current = false;
        if (mounted.current) {
          setAimedAt(null);
          // Catch up with the newest state (a fainted Pokémon stays until its replacement arrives).
          setShown((s) => Object.fromEntries((latest.current.seats || []).map((n) => [n.side, { ...n, active: n.active || (s[n.side]?.active?.fainted ? s[n.side].active : null) }])));
          setText(latest.current.ended ? "The battle is over." : latest.current.eliminated ? "You are out. Watch the others finish." : prompt(latest.current));
          endMusic(latest.current);
          onPresentationChange?.(false, lastId.current);
        }
      }
    })();
  }, [lastEvent]);

  const { me, others } = orderSeats(battle);
  const theme = battle.environment?.theme || null;
  // An opponent's name tag and, under it, its Pokémon's HP card, centred over the Pokémon (yours has no name, and its card sits beside it).
  const hud = (seat, cls) => {
    const s = shown[seat.side] || seat;
    const mon = s.active;
    return (
      <div key={seat.side} className={`ffa-hud ${cls}${s.out ? " is-out" : ""}${aimedAt === seat.side ? " is-aimed" : ""}`} data-side={seat.side} data-spot={cls}>
        <div className="ffa-name">
          {!seat.self && <b>{seat.trainer}</b>}
          {seat.ai && <i>AI</i>}
          {s.focused && !s.out && <i className="ffa-focus" title="Both opponents hit this trainer last turn: it takes less damage this turn">−25%</i>}
          {s.out && <i className="ffa-outtag">OUT</i>}
          <BallRow balls={s.balls} />
        </div>
        {mon && <Health mon={mon} opponent={!seat.self} doubles trim={!seat.self} />}
        {aimedAt === seat.side && <span className="ffa-aim" aria-label="Targeted">⌖</span>}
      </div>
    );
  };
  return (
    <BattleThemeContext.Provider value={theme}>
      <div className="battle-stage cartridge-stage ffa-stage" data-theme-doubles={theme || undefined}>
        <div className="cartridge-viewport">
          <div className="battle-field ffa-field" data-environment={battle.environment?.background || "tall-grass"}>
            <Suspense fallback={<div className="arena-loading">Preparing battlefield…</div>}>
              <FfaArena ref={arena} battle={battle} trainers={trainers.current.list} intro={trainers.current.intro} />
            </Suspense>
            {others[0] && hud(others[0], "foe0")}
            {others[1] && hud(others[1], "foe1")}
            {me && hud(me, "mine")}
          </div>
          <BattleText text={actionMessage || text} />
        </div>
      </div>
    </BattleThemeContext.Provider>
  );
}
const prompt = (b) => (b.request?.forceSwitch ? "Choose your next\nPOKéMON." : `What will ${upper((b.seats || []).find((s) => s.self)?.active)} do?`);
