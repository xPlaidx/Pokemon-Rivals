import NeutralBattleFilm from "./NeutralBattleFilm";
import { startFinalMusic } from "./battle-audio";
import { finalOpponentCue } from "./adaptive-battle-rules.js";
import { spriteName } from "./sprites";
import { useGamePreferences } from "./game-preferences";
import { visualEnvironment } from "./visual-assets";
// The battlefield for a double battle: two Pokémon on each side, played back from the battle's events. This is its own
// stage so single battles (BattleStage and Arena) are not touched by it.
import React, { lazy, Suspense, useEffect, useMemo, useLayoutEffect, useRef, useState } from "react";
import { markFaintedBall, applyHudStatus, entryHudStatus, reconcileHudSnapshot } from "./battle-hud.js";
import { Health, BattleText, CinematicScoreboard, cinematicCamera } from "./BattleStage";
import { BattleThemeContext } from "./CartridgeBattleArt";
import { textHoldMs, pauseMs } from "./battle-text-timing";
import { trace } from "./battle-trace";
import { rememberError } from "./ErrorBoundary";
import { doublesMoveImpacts, repeatsDoublesHit, sequentialDoublesTargets, nextSequentialDoublesHit } from "./doubles-move-impacts.js";
import { playbackPreferences, fixedMatchPacing } from "./battle-playback-preferences.js";
import { gamePreferences } from "./game-preferences";
import { useBattleMusic, endMusic } from "./battle-fx";

// Phaser is heavy: the field loads on its own, like the single-battle arena.
const DoublesArena = lazy(() => import("./DoublesArena"));
const pad = (list) => [list?.[0] || null, list?.[1] || null];
const upper = (mon) => String(mon?.name || mon?.species || "your Pokémon").toUpperCase();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
// What the text box asks when it is the player's turn: never about a Pokémon that has fainted.
const prompt = (b) => {
  if (b.spectator) return "Waiting for the trainers…";
  const mine = b.youSlot != null ? [(b.selfActive || [])[b.youSlot]] : b.selfActive || []; // Quads: only your own Pokémon is yours to command
  const alive = mine.filter((m) => m && !m.fainted && m.hp > 0);
  if ((b.request?.forceSwitch || []).some(Boolean) || !alive.length) return "Choose your next\nPOKéMON.";
  return `What will ${alive.map(upper).join(" and ")} do?`;
};
const slotIndex = (letter) => (letter === "b" ? 1 : 0);
// A line stays up for at least `ms`, and always long enough to be typed out and read at the chosen text speed.
const dwellFor = (text, ms, spectator) => wait(Math.max(reduced() ? 0 : pauseMs(ms,spectator), textHoldMs(text, reduced(), false, spectator)));
// Milliseconds the HP bar needs to drain from `from` to `to` (it moves one step per video frame; see useDisplayedHp).
const drainMsFor = (from, to, max, spectator) => {
  const change = Math.abs((from ?? 0) - (to ?? 0));
  if (!change || reduced()) return 0;
  const frames = max < 48 ? (change * 48) / max : change;
  return Math.min(3500, (frames / 59.7275) * 1000) / (playbackPreferences(gamePreferences(), spectator).battleSpeed || 1);
};

// The trainers on the field: in Quads each seat's trainer stands by its own Pokémon; in a double battle each side's one trainer sends out both.
function trainersOf(battle, youSlot, avatarOf) {
  const avatar = (name) => avatarOf?.(name);
  if (youSlot != null && battle.seats) {
    const me = battle.seats.find((s) => s.self), partner = battle.seats.find((s) => s.ally), foes = battle.seats.filter((s) => !s.self && !s.ally);
    return [
      me && { id: "me", back: true, avatar: avatar(me.trainer), spots: ["self0"] },
      partner && { id: "partner", back: true, avatar: avatar(partner.trainer), spots: ["self1"] },
      ...foes.slice(0, 2).map((s, i) => ({ id: `foe${i}`, back: false, avatar: avatar(s.trainer), spots: [`opponent${i}`] })),
    ].filter(Boolean);
  }
  return [
    { id: "me", back: true, avatar: avatar(battle.self?.trainer), spots: ["self0", "self1"] },
    { id: "foe", back: false, avatar: battle.opponentAvatar || avatar(battle.opponent?.trainer), pic: battle.trainer?.pic, spots: ["opponent0", "opponent1"] },
  ];
}
export default function DoublesStage({ battle, playIntro, onIntroStarted, onPresentationChange, friendBalls = false, youSlot = null, avatarOf = null, cinematic = false, actionMessage = "" }) {
  const [prefs] = useGamePreferences();
  const fixedMatch=friendBalls || fixedMatchPacing(battle);
  const dwell = (text,ms) => dwellFor(text,ms,fixedMatch);
  const drainMs = (from,to,max) => drainMsFor(from,to,max,fixedMatch);
  const reconciled = useMemo(() => reconcileHudSnapshot(battle), [battle]);
  battle = { ...reconciled, fixedMatchPacing: fixedMatch, environment: visualEnvironment(battle.environment, prefs.visualStyle) };
  useBattleMusic(battle);
  const latest = useRef(battle);
  latest.current = battle;
  const [shown, setShown] = useState(() => (playIntro ? { self: [null, null], opponent: [null, null] } : { self: pad(battle.selfActive), opponent: pad(battle.opponentActive) }));
  const [cue,setCue]=useState(null); const cueSeq=useRef(0);
  const arena = useRef(null);
  const multi = useRef(null);
  const trainers = useRef(null);
  if (!trainers.current) trainers.current = { list: trainersOf(battle, youSlot, avatarOf), intro: !!playIntro };
  // Each team as a row of balls (grey once fainted), kept in step with what is on screen.
  const [teamBalls, setTeamBalls] = useState({ self: battle.selfBalls || null, opponent: battle.opponentBalls || null });
  const syncBalls = () => setTeamBalls({ self: latest.current.selfBalls || null, opponent: latest.current.opponentBalls || null });
  // Calls the field (a puppet that draws sprites and plays the move animations); waits while it is still loading.
  const field = async (name, ...args) => {
    if(battle.spectator&&name==="move")setCue({...args[0],seq:++cueSeq.current,at:Date.now()});
    for (let i = 0; i < 80 && !arena.current && mounted.current; i++) await wait(100);
    try { return await arena.current?.[name]?.(...args); }
    catch (error) { rememberError(error, `doubles arena ${name}`); }
  };
  const [text, setText] = useState(playIntro ? "" : prompt(battle));
  const lastId = useRef(playIntro ? -1 : battle.events?.at(-1)?.id ?? -1);
  const playing = useRef(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  useLayoutEffect(() => {
    onPresentationChange?.(true);
    return () => onPresentationChange?.(false);
  }, []);
  useEffect(() => {
    if (!playIntro) {
      const cue = finalOpponentCue(battle);
      if (cue) startFinalMusic(cue);
    }
  }, []);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const put = (side, i, mon) => setShown((s) => ({ ...s, [side]: s[side].map((m, k) => (k === i ? mon : m)) }));
  // The Pokémon now standing in a slot, according to the newest state.
  const stateMon = (side, i) => (side === "self" ? latest.current.selfActive : latest.current.opponentActive)?.[i] || null;
  async function play(event, upcoming = []) {
    const b = latest.current,
      side = event.actor === b.side ? "self" : "opponent",
      i = slotIndex(event.actorSlot),
      // A move with no target of its own (Reflect, Spikes, Rain Dance) plays on its user, not on the first opponent.
      tSide = !event.target ? side : event.target === b.side ? "self" : "opponent",
      t = !event.target ? i : slotIndex(event.targetSlot),
      mon = shownRef.current[side][i];
    if (event.kind === "switch" || event.kind === "faint") multi.current = null;
    if (event.kind === "switch") {
      const species = String(event.details || "").split(",")[0];
      const now = stateMon(side, i);
      // The log says whether it is shiny ("Species, L50, M, shiny"), so a Pokémon the state no longer holds still sparkles.
      const shiny = /(^|,)\s*shiny\s*(,|$)/i.test(event.details || "");
      const base = now && spriteName(now) === species && (!event.nick || event.nick === (now.name || now.species)) ? { ...now, fainted: false, shiny: now.shiny || shiny } : { species, name: event.nick || species, level: 50, hp: 100, maxhp: 100, gender: null, shiny };
      // It comes in with the HP it had then, not what a hit later this turn left it with (that hit drains the bar).
      const entering = event.hpAfter != null ? { ...base, hp: event.hpAfter, maxhp: event.maxhpAfter || base.maxhp } : base;
      if (b.spectator) entering.publicHp = true;
      put(side, i, { ...entering, status: entryHudStatus(entering, event, upcoming) });
      const line = side === "self" && !b.spectator ? `Go! ${String(entering.name).toUpperCase()}!` : `${String(entering.name).toUpperCase()} was sent out!`;
      setText(line);
      const finalCue = side === "opponent" ? finalOpponentCue(b, upcoming) : null;
      await Promise.all([field("sendOut", side, i, entering, finalCue), dwell(line, 850)]);
    } else if (event.kind === "move") {
      const line = `${side === "opponent" && !b.spectator ? "Foe " : ""}${upper(mon)}${event.delayed ? ` took the ${event.move} attack!` : event.bideRelease ? " unleashed its Bide!" : ` used ${event.move}!`}`;
      setText(line);
      const plan = doublesMoveImpacts(event, upcoming);
      const { primary, others, miss, dollDrop, repeatKey } = plan;
      const impactSlot = (hit) => ({ tSide: hit.target === b.side ? "self" : "opponent", tSlot: slotIndex(hit.targetSlot) });
      const info = {
        side, slot: i, tSide, tSlot: t, ...(primary ? impactSlot(primary) : {}),
        move: event.move, preparing: event.preparing, damage: !!primary, miss, dollDrop, otherHits: others.map(impactSlot),
      };
      // Play the attack once. The additional targets react to their own
      // HP/substitute events instead of restarting the attack or its sound.
      multi.current = others.length ? {info, line, sequence:sequentialDoublesTargets(plan)} : repeatKey ? { info, line, key: repeatKey, seen: 0 } : null;
      await Promise.all([event.still && !event.preparing && !primary && !dollDrop ? null : field("move", info), dwell(line, 450)]);
    } else if (event.kind === "-damage") {
      const now = stateMon(tSide, t);
      const hit = shownRef.current[tSide][t];
      // Poison, a sandstorm or recoil say what hurt the Pokémon before its bar drops.
      if (event.residual && event.residualText) {
        setText(event.residualText);
        await dwell(event.residualText, 600);
      }
      const m = multi.current;
      const sequential = nextSequentialDoublesHit(m?.sequence,event);
      const repeat = !sequential && repeatsDoublesHit(m, event);
      if (sequential) {
        trace("spread-impact", { move:m.info.move, side:tSide, slot:t, id:event.id });
        await field("hit", tSide, t);
      } else if (repeat) {
        if (m.resumeText) { setText(m.line); m.resumeText = false; }
        await field("move", m.info);
      }
      // This hit's own HP when the event carries it (two hits on one Pokémon in a turn each move the bar); otherwise
      // whatever the battle state says now (events from an older server).
      const to = hit && event.hpAfter != null ? event.hpAfter : hit && now && now.species === hit.species ? now.hp : null;
      trace("hit", { side: tSide, slot: t, from: hit?.hp, to });
      if (to != null) put(tSide, t, { ...hit, hp: to, ...(event.hpAfter != null && !hit.maxhp && event.maxhpAfter ? { maxhp: event.maxhpAfter } : {}) });
      // The hit's HP bar finishes draining before the next thing (a faint, the next move) starts.
      // Direct target reactions are already played above; residual damage flickers independently.
      await Promise.all([event.residual ? field("hit", tSide, t) : null, wait(to != null ? drainMs(hit.hp, to, hit.maxhp || now?.maxhp || 100) + pauseMs(150, fixedMatch) : 0)]);
    } else if (event.kind === "-heal") {
      // Item healing has its own cartridge line before the bar rises.
      // A consumed berry already announced itself, so its heal carries no text.
      if (event.residualText) {
        setText(event.residualText);
        await dwell(event.residualText, 600);
      }
      const hit = shownRef.current[tSide][t];
      if (hit && event.hpAfter != null) {
        trace("heal", { side: tSide, slot: t, from: hit.hp, to: event.hpAfter });
        put(tSide, t, { ...hit, hp: event.hpAfter });
        await wait(Math.max(pauseMs(250, fixedMatch), drainMs(hit.hp, event.hpAfter, hit.maxhp || event.maxhpAfter || 100) + pauseMs(400, fixedMatch)));
      }
    } else if (event.kind === "faint") {
      const gone = shownRef.current[tSide][t];
      trace("faint", { who: tSide, slot: t });
      const line = `${upper(gone)} fainted!`;
      setText(line);
      if (gone) put(tSide, t, { ...gone, hp: 0, fainted: true });
      await Promise.all([field("faint", tSide, t), dwell(line, 900)]);
      setTeamBalls(prev => ({ ...prev, [tSide]: markFaintedBall(prev[tSide]) }));
    } else if (event.kind === "form") {
      // Castform: the Pokémon flashes white while "transformed!" is said.
      const line = `${upper(mon)} transformed!`;
      setText(line);
      await Promise.all([field("transform", side, i), dwell(line, 650)]);
    } else if (event.kind === "sub") {
      // The doll dropped in with the move's animation; here it is announced, takes hits, and breaks.
      const p = event.phase;
      const m=multi.current;
      if(p!=="start" && nextSequentialDoublesHit(m?.sequence,event)) trace("spread-impact", {move:m.info.move,side:tSide,slot:t,id:event.id,substitute:true});
      if (event.text) setText(event.text);
      await Promise.all([field("doll", side, i, p), event.text ? dwell(event.text, 750) : null]);
    } else if (event.kind === "message") {
      if(event.statusChange){const c=event.statusChange,s=c.side===b.side?"self":"opponent",slot=slotIndex(c.slot);setShown(old=>({...old,[s]:old[s].map((m,k)=>k===slot?applyHudStatus(m,c):m)}));}
      if(event.itemActivation && multi.current && !event.itemActivation.preDamage)multi.current.resumeText=true;
      setText(event.text);
      await dwell(event.text, 750);
    } else if (event.kind === "-miss") {
      const line = `${upper(mon)}'s attack missed!`;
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
  // A server snapshot may change status without another animation event.
  useEffect(()=>{
    if(playing.current||(lastEvent!=null&&lastEvent>lastId.current))return;
    setShown(s=>({self:pad(battle.selfActive).map((m,k)=>m&&!m.fainted?m:s.self[k]?.fainted?s.self[k]:m),opponent:pad(battle.opponentActive).map((m,k)=>m&&!m.fainted?m:s.opponent[k]?.fainted?s.opponent[k]:m)}));
  },[battle.selfActive,battle.opponentActive,lastEvent]);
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
            // Restores (including an already-fainted lead) do not replay
            // old events, but must finish drawing before releasing choices.
            await field("sync", latest.current);
            if (!mounted.current) return;
            if ((latest.current.events?.at(-1)?.id ?? -1) > lastId.current) continue;
            break;
          }
          for (const [n, event] of queue.entries()) {
            if (!mounted.current) return;
            lastId.current = event.id;
            try { await play(event, queue.slice(n + 1)); }
            catch (error) { rememberError(error, "doubles event presentation"); }
          }
        }
      } finally {
        playing.current = false;
        if (mounted.current) {
          try {
          // Catch up with the newest state; a fainted Pokémon stays on screen (empty bar) until its replacement arrives.
          setShown((s) => ({
            self: pad(latest.current.selfActive).map((m, k) => (m && !m.fainted ? m : s.self[k]?.fainted ? s.self[k] : m)),
            opponent: pad(latest.current.opponentActive).map((m, k) => (m && !m.fainted ? m : s.opponent[k]?.fainted ? s.opponent[k] : m)),
          }));
          syncBalls();
          setText(latest.current.ended ? (latest.current.spectator && latest.current.winner ? latest.current.winner + " won the battle!" : "The battle is over.") : prompt(latest.current));
          endMusic(latest.current);
          } catch (error) { rememberError(error, "doubles presentation handoff"); }
          finally { onPresentationChange?.(false, lastId.current); }
        }
      }
    })();
  }, [lastEvent]);
  // Double battles use the region's own boxes and text box, as single battles do (Johto and Sinnoh have their own).
  const theme = battle.environment?.theme || null;
  return (
    <BattleThemeContext.Provider value={theme}>
    <div className="battle-stage cartridge-stage doubles-stage" data-theme-doubles={theme || undefined}>
      <div className={`cartridge-viewport${cinematic ? " cinematic-cartridge" : ""}`}>
        {cinematic && <CinematicScoreboard battle={battle} self={shown.self} opponent={shown.opponent} balls={teamBalls}/>}
        {cinematic && <NeutralBattleFilm battle={battle} self={shown.self} opponent={shown.opponent} cue={cue} text={text}/>}
        <div
          className="battle-field doubles-field"
          aria-hidden={cinematic?true:undefined}
          data-camera={cinematic ? cinematicCamera(text,shown.self,shown.opponent) : "wide"}
          data-environment={battle.environment?.background || "tall-grass"}
          style={{ "--battle-backdrop": `url("${import.meta.env.BASE_URL}emerald/battle/${battle.environment?.backdrop || battle.environment?.background || "tall-grass"}.png")` }}
        >
          <Suspense fallback={<div className="arena-loading">Preparing battlefield…</div>}>
            <DoublesArena ref={arena} battle={battle} trainers={trainers.current.list} intro={trainers.current.intro} />
          </Suspense>
          {[1, 0].map((i) => shown.opponent[i] && (
            <div key={`ohud${i}`} className={`doubles-hud foe slot${i}`}>
              <Health spectator={battle.spectator} fixedMatch={fixedMatch} mon={shown.opponent[i]} opponent doubles ballRow={friendBalls && i === shown.opponent.findIndex(Boolean) ? teamBalls.opponent : null} />
            </div>
          ))}
          {[0, 1].map((i) => shown.self[i] && (
            <div key={`shud${i}`} className={`doubles-hud ally slot${i}${youSlot === i ? " is-you" : ""}`}>
              <Health spectator={battle.spectator} fixedMatch={fixedMatch} mon={shown.self[i]} doubles ballRow={friendBalls && youSlot != null && i === shown.self.findIndex(Boolean) ? teamBalls.self : null} />
            </div>
          ))}
        </div>
        <BattleText text={actionMessage || text} spectator={battle.spectator} fixedMatch={fixedMatch} cinematic={cinematic}/>
      </div>
    </div>
    </BattleThemeContext.Provider>
  );
}
