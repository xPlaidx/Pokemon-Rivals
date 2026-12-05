import { spriteName } from "./sprites";
import { useGamePreferences } from "./game-preferences";
import { visualEnvironment } from "./visual-assets";
// The battlefield for a double battle: two Pokémon on each side, played back from the battle's events. This is its own
// stage so single battles (BattleStage and Arena) are not touched by it.
import React, { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BallRow, Health, BattleText } from "./BattleStage";
import { BattleThemeContext } from "./CartridgeBattleArt";
import { textHoldMs, pauseMs } from "./battle-text-timing";
import { trace } from "./battle-trace";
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
  const mine = b.youSlot != null ? [(b.selfActive || [])[b.youSlot]] : b.selfActive || []; // Quads: only your own Pokémon is yours to command
  const alive = mine.filter((m) => m && !m.fainted && m.hp > 0);
  if ((b.request?.forceSwitch || []).some(Boolean) || !alive.length) return "Choose your next\nPOKéMON.";
  return `What will ${alive.map(upper).join(" and ")} do?`;
};
const slotIndex = (letter) => (letter === "b" ? 1 : 0);
// A line stays up for at least `ms`, and always long enough to be typed out and read at the chosen text speed.
const dwell = (text, ms) => wait(Math.max(reduced() ? 0 : pauseMs(ms), textHoldMs(text, reduced())));
// Milliseconds the HP bar needs to drain from `from` to `to` (it moves one step per video frame; see useDisplayedHp).
const drainMs = (from, to, max) => {
  const change = Math.abs((from ?? 0) - (to ?? 0));
  if (!change || reduced()) return 0;
  const frames = max < 48 ? (change * 48) / max : change;
  return Math.min(3500, (frames / 59.7275) * 1000) / (gamePreferences().battleSpeed || 1);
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
    { id: "foe", back: false, avatar: avatar(battle.opponent?.trainer), pic: battle.trainer?.pic, spots: ["opponent0", "opponent1"] },
  ];
}
export default function DoublesStage({ battle, playIntro, onIntroStarted, onPresentationChange, friendBalls = false, youSlot = null, avatarOf = null }) {
  const [prefs] = useGamePreferences();
  battle = { ...battle, environment: visualEnvironment(battle.environment, prefs.visualStyle) };
  useBattleMusic(battle);
  const latest = useRef(battle);
  latest.current = battle;
  const [shown, setShown] = useState(() => (playIntro ? { self: [null, null], opponent: [null, null] } : { self: pad(battle.selfActive), opponent: pad(battle.opponentActive) }));
  const arena = useRef(null);
  const multi = useRef(null);
  const trainers = useRef(null);
  if (!trainers.current) trainers.current = { list: trainersOf(battle, youSlot, avatarOf), intro: !!playIntro };
  // Each team as a row of balls (grey once fainted), kept in step with what is on screen.
  const [teamBalls, setTeamBalls] = useState({ self: battle.selfBalls || null, opponent: battle.opponentBalls || null });
  const syncBalls = () => setTeamBalls({ self: latest.current.selfBalls || null, opponent: latest.current.opponentBalls || null });
  // Calls the field (a puppet that draws sprites and plays the move animations); waits while it is still loading.
  const field = async (name, ...args) => {
    for (let i = 0; i < 80 && !arena.current && mounted.current; i++) await wait(100);
    return arena.current?.[name]?.(...args);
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
    if (!playIntro) field("sync", battle);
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
      const base = now && spriteName(now) === species ? { ...now, shiny: now.shiny || shiny } : { species, name: event.nick || species, level: 50, hp: 100, maxhp: 100, gender: null, shiny };
      // It comes in with the HP it had then, not what a hit later this turn left it with (that hit drains the bar).
      const entering = event.hpAfter != null ? { ...base, hp: event.hpAfter, maxhp: event.maxhpAfter || base.maxhp } : base;
      put(side, i, entering);
      const line = side === "self" ? `Go! ${String(entering.name).toUpperCase()}!` : `${String(entering.name).toUpperCase()} was sent out!`;
      setText(line);
      await Promise.all([field("sendOut", side, i, entering), dwell(line, 850)]);
    } else if (event.kind === "move") {
      const line = `${side === "opponent" ? "Foe " : ""}${upper(mon)} used ${event.move}!`;
      setText(line);
      // What follows this move (up to the next move, switch or faint) says whether it hit or missed.
      const after = [];
      for (const v of upcoming) {
        if (["move", "switch", "faint"].includes(v.kind)) break;
        after.push(v);
      }
      const landed = after.some((v) => v.kind === "-damage" && v.target === event.target && v.targetSlot === event.targetSlot);
      // A substitute takes the hit (or breaks) instead of the Pokémon: the move still lands, but no HP bar moves.
      const absorbed = !landed && after.some((v) => v.kind === "sub" && v.phase !== "start" && v.target === event.target && v.targetSlot === event.targetSlot);
      const damage = landed || absorbed;
      // The move that makes the doll: the doll drops in as its animation.
      const dollDrop = after.some((v) => v.kind === "sub" && v.phase === "start" && v.actor === event.actor && v.actorSlot === event.actorSlot);
      const miss = after.some((v) => ["-miss", "-immune", "-fail"].includes(v.kind));
      // A move that hit the same Pokémon several times plays once for each hit, each followed by that hit's HP drop.
      const hitsOn = (target, slot) => after.filter((v) => v.kind === "-damage" && v.target === target && v.targetSlot === slot && !v.residual).length;
      const hits = hitsOn(event.target, event.targetSlot);
      const info = { side, slot: i, tSide, tSlot: t, move: event.move, damage, miss, dollDrop };
      // Every Pokémon the move struck (Earthquake and Surf hit up to three in Quads): the animation plays on each in turn as its HP drops.
      const counts = {};
      for (const v of after) if (v.kind === "-damage" && !v.residual) counts[`${v.target}${v.targetSlot}`] = hitsOn(v.target, v.targetSlot);
      const key = `${event.target}${event.targetSlot}`;
      multi.current = Object.keys(counts).length > 1 || hits > 1 ? { info, counts, done: new Set(landed ? [key] : []), seen: {} } : null;
      await Promise.all([field("move", info), dwell(line, 450)]);
    } else if (event.kind === "-damage") {
      const now = stateMon(tSide, t);
      const hit = shownRef.current[tSide][t];
      // Poison, a sandstorm or recoil say what hurt the Pokémon before its bar drops.
      if (event.residual && event.residualText) {
        setText(event.residualText);
        await dwell(event.residualText, 600);
      }
      const m = multi.current;
      const hitKey = `${event.target}${event.targetSlot}`;
      if (m && !event.residual) {
        // The second and third victims of a spread move get the animation too; several hits on one Pokémon play once per hit.
        const again = { ...m.info, tSide, tSlot: t, damage: true, miss: false };
        if (!m.done.has(hitKey)) {
          m.done.add(hitKey);
          await field("move", again);
        } else if ((m.seen[hitKey] || 0) > 0 && (m.counts[hitKey] || 0) > 1) await field("move", again);
        m.seen[hitKey] = (m.seen[hitKey] || 0) + 1;
      }
      // This hit's own HP when the event carries it (two hits on one Pokémon in a turn each move the bar); otherwise
      // whatever the battle state says now (events from an older server).
      const to = hit && event.hpAfter != null ? event.hpAfter : hit && now && now.species === hit.species ? now.hp : null;
      trace("hit", { side: tSide, slot: t, from: hit?.hp, to });
      if (to != null) put(tSide, t, { ...(event.hpAfter != null ? hit : now), hp: to, ...(event.hpAfter != null && !hit.maxhp && event.maxhpAfter ? { maxhp: event.maxhpAfter } : {}) });
      // The hit's HP bar finishes draining before the next thing (a faint, the next move) starts.
      // A move's own animation already shook the target; only damage with no move behind it (poison, weather) flickers it.
      await Promise.all([event.residual ? field("hit", tSide, t) : null, wait(to != null ? drainMs(hit.hp, to, hit.maxhp || now?.maxhp || 100) : 0)]);
    } else if (event.kind === "faint") {
      const gone = shownRef.current[tSide][t];
      trace("faint", { who: tSide, slot: t });
      const line = `${upper(gone)} fainted!`;
      setText(line);
      if (gone) put(tSide, t, { ...gone, hp: 0, fainted: true });
      await Promise.all([field("faint", tSide, t), dwell(line, 900)]);
      syncBalls();
    } else if (event.kind === "form") {
      // Castform: the Pokémon flashes white while "transformed!" is said.
      const line = `${upper(mon)} transformed!`;
      setText(line);
      await Promise.all([field("transform", side, i), dwell(line, 650)]);
    } else if (event.kind === "sub") {
      // The doll dropped in with the move's animation; here it is announced, takes hits, and breaks.
      const p = event.phase;
      if (event.text) setText(event.text);
      await Promise.all([field("doll", side, i, p), event.text ? dwell(event.text, 750) : null]);
    } else if (event.kind === "message") {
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
          for (const [n, event] of queue.entries()) {
            if (!mounted.current) return;
            lastId.current = event.id;
            await play(event, queue.slice(n + 1));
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
          field("sync", latest.current);
          syncBalls();
          setText(latest.current.ended ? "The battle is over." : prompt(latest.current));
          endMusic(latest.current);
          onPresentationChange?.(false);
        }
      }
    })();
  }, [lastEvent]);
  // Double battles use the region's own boxes and text box, as single battles do (Johto and Sinnoh have their own).
  const theme = battle.environment?.theme || null;
  const trayBelow = friendBalls && youSlot == null;
  return (
    <BattleThemeContext.Provider value={theme}>
    <div className="battle-stage cartridge-stage doubles-stage" data-theme-doubles={theme || undefined}>
      <div className="cartridge-viewport">
        <div
          className={`battle-field doubles-field${trayBelow ? " own-tray-below" : ""}`}
          data-environment={battle.environment?.background || "tall-grass"}
          style={{ "--battle-backdrop": `url("${import.meta.env.BASE_URL}emerald/battle/${battle.environment?.backdrop || battle.environment?.background || "tall-grass"}.png")` }}
        >
          <Suspense fallback={<div className="arena-loading">Preparing battlefield…</div>}>
            <DoublesArena ref={arena} battle={battle} trainers={trainers.current.list} intro={trainers.current.intro} foeLift={trayBelow ? 20 : 0} />
          </Suspense>
          {[1, 0].map((i) => shown.opponent[i] && (
            <div key={`ohud${i}`} className={`doubles-hud foe slot${i}`}>
              <Health mon={shown.opponent[i]} opponent doubles ballRow={friendBalls && i === shown.opponent.findIndex(Boolean) ? teamBalls.opponent : null} />
            </div>
          ))}
          {[0, 1].map((i) => shown.self[i] && (
            <div key={`shud${i}`} className={`doubles-hud ally slot${i}${youSlot === i ? " is-you" : ""}`}>
              <Health mon={shown.self[i]} doubles ballRow={friendBalls && !trayBelow && i === shown.self.findIndex(Boolean) ? teamBalls.self : null} />
            </div>
          ))}
          {trayBelow && teamBalls.self?.length > 0 && shown.self.some(Boolean) &&
            <div className="health-ball-row doubles-own-team-tray" data-side="own"><BallRow balls={teamBalls.self} /></div>}
        </div>
        <BattleText text={text} />
      </div>
    </div>
    </BattleThemeContext.Provider>
  );
}
