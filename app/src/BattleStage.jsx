import { evYieldText } from "./hunt-session.js";
import { applyImpact, applyPresentationEnd } from "./battle-hud.js";
import React, {
  lazy,
  Suspense,
  useEffect,
  useContext,
  useRef,
  useState,
  useLayoutEffect,
} from "react";
import { useGamePreferences } from "./game-preferences";
import { typeStep } from "../shared/battle-pacing.js";
import { visualEnvironment } from "./visual-assets";
import { trace } from "./battle-trace";
import { expFillSound } from "./polish";
import { speciesData } from "../shared/game-data.js";
import { EFFECT_SIZES as effects } from "./move-animation";
import { spriteId, spriteUrl, spriteName } from "./sprites";
import entryFrames from "./emerald-entry-frames.json";
import {
  CartridgeCanvas,
  drawDialogue,
  drawHealth,
  loadArt,
  loadTrayArt,
  BattleThemeContext,
} from "./CartridgeBattleArt";
function ArenaUnavailable() {
  return (
    <div className="arena-loading arena-unavailable" role="alert">
      <p>The battlefield couldn’t load. Your encounter is saved.</p>
      <button
        className="btn secondary"
        onClick={() => window.location.reload()}
      >
        Reload Pokemon Rivals
      </button>
    </div>
  );
}
const loadArena = () =>
  import("./Arena").catch(() => ({ default: ArenaUnavailable }));
const Arena = lazy(loadArena);
// Warm the battlefield chunk, HUD art and every texture the arena asks for as
// soon as the app is up, so the first encounter opens without a hang or a
// half-drawn field. Images are decoded now so they are ready when Phaser loads.
const warmed = [];
function warmBattleAssets() {
  const base = import.meta.env.BASE_URL + "emerald/";
  const files = [
    ...["tall-grass", "building", "cave", "rock", "sand", "water", "underwater"].map(
      (name) => `battle/${name}.png`,
    ),
    "avatars/red-sendout.png",
    "avatars/red-portrait.png",
    "items/poke_ball.png",
    "items/great_ball.png",
    "inventory/ultra_ball.png",
    "battle/anims/atlas.png",
    ...Object.keys(effects).map((name) => `battle/effects/${name}.png`),
  ];
  for (const file of files) {
    const image = new Image();
    image.decoding = "async";
    image.src = base + file;
    image.decode?.().catch(() => {});
    warmed.push(image);
  }
}
// Fetches and decodes the pictures one particular battle will ask the arena for (both Pokémon, the opponent's
// entrance sheet, the trainer picture, the field), so they are in memory by the time Phaser loads them. Resolves
// when they are decoded, or when one fails (it never rejects).
export function warmForBattle(battle) {
  const base = import.meta.env.BASE_URL;
  const urls = [];
  const { self, opponent } = battle || {};
  if (opponent) {
    urls.push(spriteUrl(spriteName(opponent, true), { back: false, shiny: opponent.shiny }));
    if (entryFrames[spriteId(spriteName(opponent))])
      urls.push(`${base}sprites/pet${opponent.shiny ? "-shiny" : ""}/${spriteId(spriteName(opponent))}.png`);
  }
  if (self) urls.push(spriteUrl(spriteName(self, true), { back: true, shiny: self.shiny }));
  if (battle?.trainer?.pic) urls.push(`${base}emerald/trainers/${battle.trainer.pic}`.replace(/(\.png)?$/, ".png"));
  urls.push(`${base}emerald/battle/${battle?.environment?.backdrop || battle?.environment?.background || "tall-grass"}.png`);
  if (battle?.environment?.theme) loadArt(battle.environment.theme).catch(() => {});
  return Promise.all(
    urls.map(
      (url) =>
        new Promise((resolve) => {
          const image = new Image();
          image.decoding = "async";
          image.onload = image.onerror = () => resolve();
          image.src = url;
          image.decode?.().then(resolve, resolve);
          warmed.push(image);
        }),
    ),
  );
}
export function preloadBattle() {
  const timer = setTimeout(() => {
    loadArena();
    loadArt().catch(() => {});
    warmBattleAssets();
  }, 200);
  return () => clearTimeout(timer);
}
import {
  experienceNeeded,
  experienceProgress,
  totalExperience,
} from "../shared/pokemon-growth.js";

function useExperienceBar({ before, after, ready }) {
  const [frame, setFrame] = useState(null);
  useEffect(() => {
    setFrame(null);
    if (!before || !after || !ready) return;
    const startTotal =
      totalExperience(before.species, before.level) + before.xp;
    const endTotal =
      totalExperience(before.species, after.level) +
      (experienceProgress(after) / 100) *
        experienceNeeded({ species: before.species, level: after.level });
    if (endTotal <= startTotal) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFrame({ level: after.level, progress: experienceProgress(after) });
      return;
    }
    const start = performance.now();
    let frameId;
    expFillSound(860);
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / 860);
      const total = startTotal + (endTotal - startTotal) * progress;
      let level = before.level;
      while (
        level < after.level &&
        total >= totalExperience(before.species, level + 1)
      )
        level++;
      const xp = total - totalExperience(before.species, level);
      setFrame({
        level,
        progress:
          progress === 1
            ? experienceProgress(after)
            : experienceProgress({ ...before, growthVersion: 1, level, xp }),
      });
      if (progress < 1) frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [before, after, ready]);
  return (
    frame || { progress: experienceProgress(before), level: before?.level }
  );
}

// Emerald advances HP once per video frame, using fixed-point steps for small max HP.
function useDisplayedHp(mon) {
  const [prefs] = useGamePreferences();
  const identity = mon?.id ?? mon?.species;
  const hp = mon?.hp;
  const max = mon?.maxhp;
  const current = useRef(null);
  const [displayed, setDisplayed] = useState(null);
  useLayoutEffect(() => {
    if (hp == null) return;
    const step = max < 48 ? Math.floor((max * 256) / 48) : 256;
    if (
      identity !== current.current?.identity ||
      !step ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      current.current = { identity, value: hp * 256 };
      setDisplayed(hp);
      return;
    }
    let frame;
    const start = performance.now();
    const initial = current.current.value;
    const direction = Math.sign(hp * 256 - initial);
    const tick = (time) => {
      const ticks = Math.floor(((time - start) * 59.7275 * prefs.battleSpeed) / 1000);
      const difference = Math.min(Math.abs(hp * 256 - initial), ticks * step);
      const value = initial + direction * difference;
      current.current.value = value;
      setDisplayed(
        direction < 0 ? Math.ceil(value / 256) : Math.floor(value / 256),
      );
      if (value !== hp * 256) frame = requestAnimationFrame(tick);
    };
    if (direction) frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [identity, hp, max, prefs.battleSpeed]);
  return displayed ?? hp;
}
// The foe trainer's team as a tray of little balls under their HP box, drawn from Emerald's own status summary bar
// (flipped for the foe, as in the game) and ball tiles: a ball per Pokémon (dark once it has fainted) and an empty ring
// for the slots a smaller team does not use. Tiles in the sheet: ready, empty, status, fainted.
const TRAY_W = 104,
  TRAY_H = 12;
function PartyBalls({ balls, visible }) {
  const ref = useRef(null);
  const [art, setArt] = useState(null);
  useEffect(() => {
    let live = true;
    loadTrayArt().then((a) => live && setArt(a)).catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  useLayoutEffect(() => {
    if (!art || !ref.current) return;
    const ctx = ref.current.getContext("2d");
    ctx.clearRect(0, 0, TRAY_W, TRAY_H);
    // The bar: the sheet's first 104 pixels, mirrored so it fades out towards the screen edge.
    ctx.save();
    ctx.translate(TRAY_W, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(art["ball-bar"], 0, 0, TRAY_W, 8, 0, 4, TRAY_W, 8);
    ctx.restore();
    for (let i = 0; i < 6; i++) {
      const tile = balls[i] === "fainted" ? 3 : balls[i] ? 0 : 1;
      ctx.drawImage(art["ball-display"], tile * 8, 0, 8, 8, 30 + i * 10, 0, 8, 8);
    }
  }, [art, balls]);
  return (
    <div className="party-balls" data-visible={visible ? "true" : "false"} role="img" aria-label={`${balls.filter((b) => b !== "fainted").length} of ${balls.length} Pokémon left`}>
      <canvas ref={ref} width={TRAY_W} height={TRAY_H} aria-hidden="true" />
    </div>
  );
}
// A trainer's team as the cartridge's little Poké Balls (a grey one for each that has fainted): used by the three-way battle.
export function BallRow({ balls }) {
  const ref = useRef(null);
  const [art, setArt] = useState(null);
  useEffect(() => {
    let live = true;
    loadTrayArt().then((a) => live && setArt(a)).catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const width = balls.length * 10 - 2;
  useLayoutEffect(() => {
    if (!art || !ref.current) return;
    const ctx = ref.current.getContext("2d");
    ctx.clearRect(0, 0, width, 8);
    balls.forEach((b, i) => ctx.drawImage(art["ball-display"], (b === "fainted" ? 3 : 0) * 8, 0, 8, 8, i * 10, 0, 8, 8));
  }, [art, balls, width]);
  return (
    <span className="ball-row" role="img" aria-label={`${balls.filter((b) => b !== "fainted").length} of ${balls.length} Pokémon left`}>
      <canvas ref={ref} width={width} height={8} aria-hidden="true" />
    </span>
  );
}
export function Health({
  mon,
  opponent = false,
  owned = false,
  evYield = null,
  experience,
  updated,
  growthReady,
  doubles = false,
  trim = false,
  balls = null,
  ballsVisible = false,
  ballRow = null,
}) {
  const hudTheme = useContext(BattleThemeContext);
  // A Pokémon scaled to the level cap earns nothing: its box shows the capped level and no EXP bar.
  if (mon?.scaled) experience = updated = undefined;
  const { progress, level } = useExperienceBar({
    before: experience,
    after: updated,
    ready: growthReady,
  });
  // After a level-up the battle snapshot still holds the old max HP; show
  // the party member's new values once the bar has reached the new level.
  // (Same rule as shared/condition.js: HP rises by the max HP gained.)
  const newMax = updated?.stats?.hp;
  if (mon && !opponent && level != null && level > mon.level && newMax > mon.maxhp)
    mon = { ...mon, hp: mon.hp > 0 ? mon.hp + (newMax - mon.maxhp) : 0, maxhp: newMax };
  const displayedHp = useDisplayedHp(mon);
  if (!mon) return null;
  return (
    <div className={`hp-panel cartridge-health ${opponent ? "enemy" : "ally"}`} data-hud-theme={hudTheme || "emerald"} data-species={mon.species} data-hp={displayedHp}>
      <CartridgeCanvas
        width={128}
        // Your card is always the full height, with the EXP strip row (empty at the level cap), so it never moves or gets clipped.
        height={doubles ? 28 : opponent ? 40 : 48}
        draw={(ctx, assets) =>
          drawHealth(ctx, assets, {
            mon,
            opponent,
            hp: displayedHp,
            level: level ?? mon.level,
            progress: experience ? progress : 0,
            owned,
            compact: false,
            doubles,
            trim,
          })
        }
      />
      {opponent && evYield && <span className="wild-ev-indicator">EV: {evYieldText(evYield, true)}</span>}
      {opponent && balls?.length > 1 && <PartyBalls balls={balls} visible={ballsVisible} />}
      {ballRow?.length > 0 && (
        <div className="health-ball-row" data-side={opponent ? "foe" : "own"}>
          <BallRow balls={ballRow} />
        </div>
      )}
      <div className="sr-only">
        <strong>{mon.name || mon.species}</strong>
        <span>Lv. {level ?? mon.level}</span>
      </div>
      {(!opponent || mon.status) && (
        <footer className="sr-only">
          {mon.status && mon.status.toUpperCase()}
          {!opponent && `${mon.hp} / ${mon.maxhp}`}
        </footer>
      )}
      {!opponent && experience && (
        <div className="battle-exp sr-only">
          <div
            role="progressbar"
            aria-label="Experience"
            aria-valuenow={Math.floor(progress)}
          />
        </div>
      )}
    </div>
  );
}
export function BattleText({ text }) {
  const [prefs] = useGamePreferences();
  const [visible, setVisible] = useState(text);
  useEffect(() => {
    trace("shown", { text });
    if (
      prefs.textSpeed === "instant" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setVisible(text);
      trace("typed", { text });
      return;
    }
    let n = 0;
    setVisible("");
    const { interval, chars } = typeStep(prefs.textSpeed, prefs.battleSpeed);
    const timer = setInterval(() => {
      n += chars;
      setVisible(text.slice(0, n));
      if (n >= text.length) {
        clearInterval(timer);
        trace("typed", { text });
      }
    }, interval);
    return () => clearInterval(timer);
  }, [text, prefs.textSpeed, prefs.battleSpeed]);
  return (
    <div className="battle-message">
      <CartridgeCanvas
        width={240}
        height={48}
        draw={(ctx, assets) => drawDialogue(ctx, assets, visible)}
      />
      <span className="sr-only" role="status">
        {text}
      </span>
    </div>
  );
}
export default function BattleStage({
  battle,
  playIntro,
  skipInitialSelfEntry = false,
  onIntroStarted,
  onPresentationChange,
  experienceBefore,
  experienceAfter,
  growthReady,
  wildEV = false,
  caughtSpecies = [],
  friendBalls = false,
  fieldTools = null,
}) {
  const [framePrefs] = useGamePreferences();
  battle = { ...battle, environment: visualEnvironment(battle.environment, framePrefs.visualStyle) };
  useLayoutEffect(() => {
    onPresentationChange(true);
    return () => onPresentationChange(false);
  }, []);
  const intro = useRef(playIntro);
  const skipSelfEntry = useRef(skipInitialSelfEntry);
  const latest = useRef(battle);
  latest.current = battle;
  // The foe's tray follows the show too: a ball goes dark when the Pokémon actually faints on screen.
  const [balls, setBalls] = useState(battle.opponentBalls || null);
  // Friend battles show both teams as a row of balls (grey once fainted) beside the HP cards, kept in step with the show.
  const [teamBalls, setTeamBalls] = useState({ self: battle.selfBalls || null, opponent: battle.opponentBalls || null });
  const syncTeamBalls = (side) => setTeamBalls((t) => ({ ...t, ...(side !== "self" ? { opponent: latest.current.opponentBalls || null } : {}), ...(side !== "opponent" ? { self: latest.current.selfBalls || null } : {}) }));
  // The tray is not on screen all the time: it fades in when the foe's Pokémon faints, stays while the trainer sends
  // out the next one, then fades away.
  const [ballsVisible, setBallsVisible] = useState(false);
  const ballsTimer = useRef(0);
  useEffect(() => () => clearTimeout(ballsTimer.current), []);
  const [shown, setShown] = useState(battle),
    [text, setText] = useState(
      playIntro && battle.turn === 1
        ? ""
        : `What will\n${(battle.self?.name || battle.self?.species || "your Pokémon").toUpperCase()} do?`,
    );
  useEffect(() => {
    // While the faint and send-out animations are playing, the HUD must keep
    // showing the Pokémon still on stage; it moves to the next one when that
    // Pokémon is sent out (see `impact`) or the presentation ends.
    if (stagePlaying.current) return;
    setShown((s) => ({
      ...s,
      self:
        s.self?.species === battle.self?.species &&
        s.self?.id === battle.self?.id
          ? s.self
          : battle.self,
      opponent:
        s.opponent?.species === battle.opponent?.species &&
        s.opponent?.id === battle.opponent?.id
          ? s.opponent
          : battle.opponent,
    }));
  }, [
    battle.self?.id,
    battle.opponent?.id,
    battle.self?.species,
    battle.opponent?.species,
  ]);
  useEffect(() => {
    const announce = (event) => setText(event.detail);
    window.addEventListener("rivals:battle-message", announce);
    return () => window.removeEventListener("rivals:battle-message", announce);
  }, []);
  const previousEvent = useRef(battle.events?.at(-1)?.id);
  // True from the moment new battle events arrive until the Arena has played
  // them all.
  const stagePlaying = useRef(false);
  useLayoutEffect(() => {
    const id = battle.events?.at(-1)?.id;
    if (id !== previousEvent.current) {
      previousEvent.current = id;
      stagePlaying.current = true;
      onPresentationChange(true);
    }
  }, [battle.events?.at(-1)?.id]);
  // A side whose Pokémon fainted keeps showing it (empty bar) until its
  // replacement is actually sent out; a safety timer releases it if no send-out
  // ever plays (for example after a resume).
  const awaiting = useRef({ self: false, opponent: false });
  const release = useRef(0);
  function presenting(value) {
    stagePlaying.current = !!value;
    onPresentationChange(value);
    if (value) return;
    setBalls(latest.current.opponentBalls || null);
    syncTeamBalls();
    setShown((s) => applyPresentationEnd(s, latest.current, awaiting.current));
    clearTimeout(release.current);
    if (awaiting.current.self || awaiting.current.opponent)
      release.current = setTimeout(() => {
        awaiting.current = { self: false, opponent: false };
        setShown(latest.current);
      }, 4000);
  }
  useEffect(() => () => clearTimeout(release.current), []);
  // Bring a side's HUD up to date mid-animation: damage (same Pokémon), a faint
  // (empty the bar of the Pokémon that fell, even if the newest state already
  // holds its replacement) or a send-out (show the Pokémon now on stage).
  function impact(side, kind = "hit", hpFraction = null) {
    if (side === "opponent" && (kind === "faint" || kind === "entry")) setBalls(latest.current.opponentBalls || null);
    if (kind === "faint" || kind === "entry") syncTeamBalls(side);
    if (side === "opponent" && kind === "faint") {
      clearTimeout(ballsTimer.current);
      setBallsVisible(true);
      ballsTimer.current = setTimeout(() => setBallsVisible(false), 6000); // safety: a battle that ends here
    } else if (side === "opponent" && kind === "entry") {
      // Only a send-out that follows a faint keeps the tray; the opening one does not show it.
      clearTimeout(ballsTimer.current);
      ballsTimer.current = setTimeout(() => setBallsVisible(false), 1800);
    }
    setShown((s) => applyImpact(s, latest.current, side, kind, awaiting.current, hpFraction));
  }
  const environment = battle.environment?.background || "tall-grass",
    // Sinnoh places use Platinum's backdrops for the time of day; everything else the Emerald ones.
    backdrop = battle.environment?.backdrop || environment;
  return (
    <BattleThemeContext.Provider value={battle.environment?.theme || null}>
    <div className="battle-stage cartridge-stage">
      <div className="cartridge-viewport">
        <div
          className="battle-field"
          data-environment={environment}
          style={{
            "--battle-backdrop": `url("${import.meta.env.BASE_URL}emerald/battle/${backdrop}.png")`,
          }}
        >
          {fieldTools && <div className="battle-field-actions" role="group" aria-label="Battlefield controls">{fieldTools}</div>}
          <Suspense
            fallback={
              <div
                className="arena-loading"
                data-entry-self="pending"
                data-entry-opponent="pending"
              >
                Preparing battlefield…
              </div>
            }
          >
            <Arena
              key={backdrop}
              battle={battle}
              playIntro={intro.current}
              skipInitialSelfEntry={skipSelfEntry.current}
              onIntroStarted={() => {
                // The entrance plays once per battle, even if the arena remounts.
                intro.current = false;
                onIntroStarted?.();
              }}
              onMessage={setText}
              onPresentationChange={presenting}
              onImpact={impact}
            />
          </Suspense>
          <Health
            mon={shown.opponent}
            balls={battle.kind === "trainer" ? balls : null}
            ballsVisible={ballsVisible}
            ballRow={friendBalls ? teamBalls.opponent : null}
            opponent
            evYield={wildEV && shown.opponent ? speciesData(shown.opponent.species)?.evYield : null}
            owned={
              !!shown.opponent &&
              caughtSpecies.includes(speciesData(shown.opponent.species)?.id)
            }
          />
          <Health
            mon={shown.self}
            experience={shown.tower ? undefined : experienceBefore?.find((c) => c.id === shown.self?.id)}
            updated={experienceAfter?.find((c) => c.id === shown.self?.id)}
            growthReady={growthReady}
            ballRow={friendBalls ? teamBalls.self : null}
          />
        </div>
        <BattleText text={text} />
      </div>
    </div>
    </BattleThemeContext.Provider>
  );
}
