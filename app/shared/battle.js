import "./truant-recharge.js";
// Shared battle rules and presentation; online authority remains on the server.
import { speciesData } from "./game-data.js";
import "./move-split.js";
import "./custom-sim-items.js";
import { chooseWithItems } from "./doubles-items.js";
import {
  AI,
  planDoublesTurn,
  chooseDoublesSendOuts,
  chooseMove,
  chooseSendOut,
  shouldSwitch,
  shouldUseItem,
  useTrainerItem,
} from "./trainer-ai.js";
import { splitForm } from "./forms.js";
import { Dex } from "@pkmn/sim";
import { isSequentialGen4Spread } from "./gen4-spread.js";
// Initial/caught moves: the last four distinct Emerald level-up moves at this level.
// `exclude` lists moves to skip, so the next most recent move takes their place.
export function movesFor(species, level = 5, exclude = []) {
  const record = speciesData(species);
  if (!record) throw new Error(`Unsupported Pokémon: ${species}`);
  const learned = [];
  for (const entry of record.naturalLevelUp || record.levelUp) {
    if (entry.level > Math.min(100, level)) continue;
    if (exclude.includes(entry.move)) continue;
    if (!learned.includes(entry.move)) learned.push(entry.move);
  }
  return learned.slice(-4);
}
// Moves a wild Pokémon never knows (so none is ever caught with them either).
export const WILD_BANNED_MOVES = ["perishsong"];
export const wildMoves = (species, level) => movesFor(species, level, WILD_BANNED_MOVES);
// Gives a wild Pokémon its moves without the banned ones, keeping any moves it already has.
export function banWildMoves(c) {
  if (!c) return c;
  c.moveIds = c.moveIds ? c.moveIds.filter((m) => !WILD_BANNED_MOVES.includes(m)) : wildMoves(c.species, c.level);
  return c;
}

// Rivals has no PP Ups: the simulator otherwise grants three to every move.
export function useBasePP(b) {
  let changed = false;
  for (const side of b.sides.filter(Boolean))
    for (const mon of side.pokemon) {
      for (const slot of new Set([...mon.baseMoveSlots, ...mon.moveSlots])) {
        // FireRed PP: base plus a fifth per PP Up (the set carries the Pokémon's PP Ups).
        const raw = b.dex.moves.get(slot.id).pp,
          ups = Math.min(3, mon.set?.rivalsPpUps?.[slot.id] || 0),
          base = raw + Math.floor((raw * ups) / 5);
        if (slot.maxpp > base) {
          slot.pp = Math.max(0, base - (slot.maxpp - slot.pp));
          slot.maxpp = base;
          changed = true;
        }
      }
      mon.ppUps.fill(0);
    }
  if (changed && b.requestState && !b.ended) b.makeRequest(b.requestState);
}
// Cartridge-style lines for a Pokémon that cannot act, and for sleep starting
// and ending. `parts` is a split battle-log line.
const STAT_NAMES = { atk: "ATTACK", def: "DEFENSE", spa: "SP. ATK", spd: "SP. DEF", spe: "SPEED", accuracy: "ACCURACY", evasion: "EVASIVENESS" };
const MAJOR = {
  par: (n) => `${n} is paralyzed! It may be unable to move!`,
  brn: (n) => `${n} was burned!`,
  psn: (n) => `${n} was poisoned!`,
  tox: (n) => `${n} was badly poisoned!`,
  frz: (n) => `${n} was frozen solid!`,
};
const CURED = {
  par: (n) => `${n} was cured of paralysis!`,
  brn: (n) => `${n}'s burn was healed!`,
  psn: (n) => `${n} was cured of its poisoning!`,
  tox: (n) => `${n} was cured of its poisoning!`,
  frz: (n) => `${n} was defrosted!`,
};
const CHARGE_NARRATION = {
  "Solar Beam": n => `${n} absorbed sunlight!`,
  "Razor Wind": n => `${n} whipped up a whirlwind!`,
  "Fly": n => `${n} flew up high!`,
  "Dig": n => `${n} burrowed underground!`,
  "Skull Bash": n => `${n} tucked in its head!`,
  "Sky Attack": n => `${n} became cloaked in a harsh light!`,
  "Dive": n => `${n} hid underwater!`,
  "Bounce": n => `${n} sprang up!`,
  "Shadow Force": n => `${n} vanished instantly!`,
};
// Only narrate items explicitly revealed by the engine's public protocol.
const itemSource = parts => parts.find(x => x.startsWith("[from] item: "))?.slice(13) || null;
const itemActor = ident => ident?.split(": ").slice(1).join(": ") || "The Pokémon";
const revealedItem = parts => (parts[3] || "").replace(/^item: /, "");
const itemEventActor = parts => ({ actor: parts[2]?.slice(0, 2), actorSlot: parts[2]?.slice(2, 3) });
const priorItemConsumption = (log, id, ident, item) => {
  // Scan back through this action only. Leppa/Custap's second [consumed]
  // cue and resist-berry [weaken] lines can describe an already-announced
  // consumption; a later, recycled berry is a distinct activation.
  for (let i = id - 1; i >= 0; i--) {
    const p = log[i].split("|");
    if (["move","switch","drag","faint","turn","upkeep"].includes(p[1])) break;
    if (!log[i - 1]?.startsWith("|split|") && p[1] === "-enditem" && p[2] === ident && revealedItem(p) === item &&
        !p.includes("[silent]") && !p.includes("[weaken]")) return true;
  }
  return false;
};
function heldItemActivation(log, id, parts) {
  const kind = parts[1], item = kind === "-start" ? itemSource(parts) : revealedItem(parts), name = itemActor(parts[2]);
  if (!item || !parts[2] || parts.includes("[silent]")) return null;
  let text, preDamage = false;
  if (kind === "-enditem") {
    // Trick and Switcheroo retain their dedicated item-exchange lines.
    if (parts.includes("[from] move: Trick") || parts.includes("[from] move: Switcheroo")) return null;
    const from = parts.find(x => x.startsWith("[from]"));
    if (parts.includes("[eat]")) {
      text = `${name} ate its ${item}!`;
      preDamage = log.slice(id + 1, id + 5).some(line => {
        const next = line.split("|");
        return next[1] === "-enditem" && next[2] === parts[2] && revealedItem(next) === item && next.includes("[weaken]");
      });
    } else if (parts.includes("[weaken]")) {
      if (priorItemConsumption(log, id, parts[2], item)) return null;
      text = `${name}'s ${item} weakened the attack!`;
      preDamage = true;
    } else if (from === "[from] stealeat") {
      const eater = itemActor(parts.find(x => x.startsWith("[of] "))?.slice(5));
      text = `${eater} ate ${name}'s ${item}!`;
    } else if (from === "[from] move: Fling") {
      text = `${name} flung its ${item}!`;
    } else if (from?.startsWith("[from] move: ")) {
      // A revealed knock-off/removal is not an item activation.
      text = `${name} lost its ${item}!`;
    } else if (from) {
      // Unknown protocol sources need their own semantic rule, not a guess.
      return null;
    } else if (item === "Focus Sash") {
      text = `${name} hung on using Focus Sash!`;
    } else if (item === "Power Herb") {
      text = `${name} used its Power Herb!`;
      preDamage = true;
    } else if (item === "White Herb") {
      text = `${name}'s White Herb restored its stats!`;
    } else if (item === "Micle Berry") {
      // An actual second effect on the next attack, not a second eating.
      text = `${name}'s Micle Berry boosted its aim!`;
      preDamage = true;
    } else {
      text = `${name} used its ${item}!`;
    }
  } else if (kind === "-activate" && parts[3]?.startsWith("item: ")) {
    if (parts.includes("[consumed]") && priorItemConsumption(log, id, parts[2], item)) return null;
    text = item === "Focus Band"
      ? `${name} hung on using Focus Band!`
      : `${name}'s ${item} activated!`;
    preDamage = item === "Focus Band";
  } else if (kind === "-item" && parts.includes("[from] move: Recycle")) {
    text = `${name} recovered its ${item}!`;
  } else if (kind === "-start" && item === "Destiny Knot" && /^(move: )?Attract$/.test(parts[3])) {
    const holder = itemActor(parts.find(x => x.startsWith("[of] "))?.slice(5));
    text = `${holder}'s Destiny Knot infatuated ${name}!`;
  } else return null;
  return { id, kind: "message", ...itemEventActor(parts), text, itemActivation: {
    item, side: parts[2]?.slice(0, 2), slot: parts[2]?.slice(2, 3), preDamage
  }};
}

export function statusNarration(parts, viewerSide = null) {
  const bare = parts[2]?.split(": ")[1] || "The Pokémon";
  // The other trainer's Pokémon read "Foe NAME", as on the cartridge.
  const foe = viewerSide && parts[2] && !parts[2].startsWith(viewerSide);
  const name = foe ? `Foe ${bare.toUpperCase()}` : bare.toUpperCase();
  const kind = parts[1];
  if (kind === "-prepare") return CHARGE_NARRATION[parts[3]]?.(name) || null;
  // Trick and Switcheroo publicly reveal the actual item each Pokémon received.
  // Read the event, not the held item at the end of the turn (it may already be consumed).
  if (
    (kind === "-item" || kind === "-enditem") &&
    parts[3] &&
    parts.slice(4).some((tag) => tag === "[from] move: Trick" || tag === "[from] move: Switcheroo")
  )
    return kind === "-item"
      ? `${name} received ${parts[3]}!`
      : `${name} gave up ${parts[3]} and is no longer holding an item!`;
  // Stat changes: "SANDSHREW's DEFENSE fell!", "SQUIRTLE's ATTACK sharply rose!".
  if (kind === "-boost" || kind === "-unboost") {
    const n = Number(parts[4]) || 1,
      stat = STAT_NAMES[parts[3]] || String(parts[3] || "").toUpperCase(),
      up = kind === "-boost";
    return `${name}'s ${stat} ${n >= 2 ? (up ? "sharply rose" : "harshly fell") : up ? "rose" : "fell"}!`;
  }
  if (kind === "-status" && itemSource(parts)) {
    const item = itemSource(parts), inflicted = {par:"paralyzed",brn:"burned",psn:"poisoned",tox:"badly poisoned",frz:"frozen",slp:"put to sleep"}[parts[3]];
    if (inflicted) return `${bare.toUpperCase()} was ${inflicted} by ${item}!`;
  }
  if (kind === "-status" && MAJOR[parts[3]]) return MAJOR[parts[3]](name);
  if (kind === "-curestatus" && CURED[parts[3]]) return CURED[parts[3]](name);
  if (kind === "-start") {
    const what = String(parts[3] || "").replace(/^move: /, "");
    if (what === "Bide") return `${name} is storing energy!`;
    if (what === "confusion") return `${name} became confused!`;
    if (what === "Leech Seed") return `${name} was seeded!`;
    if (what === "Focus Energy") return `${name} is getting pumped!`;
    if (what === "Substitute") return `${name} made a SUBSTITUTE!`;
    if (what === "Disable") return `${name}'s move was disabled!`;
    if (what === "Curse") return `${name} cut its own HP and laid a curse!`;
    if (what === "Encore") return `${name} received an ENCORE!`;
    if (what === "Taunt") return `${name} fell for the TAUNT!`;
    if (what === "Torment") return `${name} was subjected to TORMENT!`;
    if (what === "Ingrain") return `${name} planted its roots!`;
    if (what === "Nightmare") return `${name} began having a NIGHTMARE!`;
    if (what === "Yawn") return `${name} grew drowsy!`;
  }
  if (kind === "-end") {
    const what = String(parts[3] || "").replace(/^move: /, "");
    if (what === "confusion") return `${name} snapped out of its confusion!`;
    if (what === "Disable") return `${name}'s move is no longer disabled!`;
    if (what === "Encore") return `${name}'s ENCORE ended!`;
    if (what === "Taunt") return `${name}'s TAUNT wore off!`;
    if (what === "Substitute") return `${name}'s SUBSTITUTE faded!`;
  }
  // A hit the substitute took instead of the Pokémon.
  if (kind === "-activate" && /^(move: )?Substitute$/.test(parts[3] || "") && parts.includes("[damage]"))
    return `The SUBSTITUTE took damage for ${name}!`;
  if (kind === "-singleturn" && parts[3] === "move: Focus Punch") return `${name} is tightening its focus!`;
  if (kind === "cant" && parts[3] === "Focus Punch") return `${name} lost its focus and couldn’t move!`;
  if (kind === "cant")
    return (
      {
        slp: `${name} is fast asleep!`,
        par: `${name} is paralyzed! It can't move!`,
        frz: `${name} is frozen solid!`,
        flinch: `${name} flinched!`,
        confusion: `${name} is confused!`,
        recharge: `${name} must recharge!`,
        "ability: Truant": `${name} is loafing around!`,
      }[parts[3]] || null
    );
  if (kind === "-status" && parts[3] === "slp") return `${name} fell asleep!`;
  if (kind === "-curestatus" && parts[3] === "slp") return `${name} woke up!`;
  return null;
}
// "63/110", "63/110 psn" or "0 fnt" from a |-damage| line. Your own Pokémon keep exact HP; a foe's is a percentage of 100, as in
// the snapshot (the log carries the foe's exact HP too, and it must not leak).
// What hurt a Pokémon outside a move ("|-damage|...|[from] Sandstorm"): the line shown before its HP drops.
const RESIDUAL = {
  sandstorm: (n) => `${n} is buffeted by the sandstorm!`,
  hail: (n) => `${n} is pelted by hail!`,
  psn: (n) => `${n} is hurt by poison!`,
  tox: (n) => `${n} is hurt by poison!`,
  brn: (n) => `${n} is hurt by its burn!`,
  "leech seed": (n) => `${n}'s health is sapped by LEECH SEED!`,
  recoil: (n) => `${n} is hit with recoil!`,
  confusion: () => "It hurt itself in its confusion!",
  curse: (n) => `${n} is afflicted by the CURSE!`,
  nightmare: (n) => `${n} is locked in a NIGHTMARE!`,
  spikes: (n) => `${n} was hurt by SPIKES!`,
};
export function residualNarration(parts, viewerSide) {
  const from = parts.find((x) => x.startsWith("[from]"));
  if (!from) return null;
  const key = from.replace("[from]", "").replace(/^\s*(move|ability|item): /i, "").trim().toLowerCase();
  const bare = parts[2]?.split(": ")[1] || "The Pokémon";
  const foe = viewerSide && parts[2] && !parts[2].startsWith(viewerSide);
  const name = foe ? `Foe ${bare.toUpperCase()}` : bare.toUpperCase();
  const item = itemSource(parts);
  if (item) return `${bare.toUpperCase()} was hurt by ${item}!`;
  return RESIDUAL[key]?.(name) ?? null;
}
const damageHp = (text, own) => {
  const m = String(text || "").match(/^(\d+)(?:\/(\d+))?/);
  if (!m) return {};
  const hp = Number(m[1]), max = m[2] ? Number(m[2]) : 0;
  if (own) return { hpAfter: hp, ...(max ? { maxhpAfter: max } : {}) };
  return { hpAfter: max ? Math.ceil((hp / max) * 100) : hp, maxhpAfter: 100 };
};
export const isDoubles = (b) => b?.gameType === "doubles";
// Has this side finished choosing for the turn (or has nothing to choose)? In a double battle the engine fills in a slot by itself
// when its Pokémon fainted with nothing to replace it, so a half-made choice is not a locked one: only a finished choice is.
export const choiceLocked = (b, sideId) => (isDoubles(b) ? !!b[sideId]?.isChoiceDone?.() : !!b[sideId]?.choice?.actions?.length);
// Unown's letter is part of the simulator's species name ("Unown-B"); the screen gets the species and the form apart.
export const nameView = (name) => {
  const { species, form } = splitForm(name);
  return form === undefined ? { species } : { species, form };
};
// One active Pokémon as the screen needs it (the player's own, with exact HP; the foe's HP as a percentage).
const hiddenWhileCharging = mon => ["fly","dig","dive","bounce","shadowforce"].some(id => !!mon.volatiles?.[id]);
export const activeView = (mon, own) =>
  mon
    ? {
        id: mon.set.rivalsId,
        slot: mon.position,
        ...nameView(mon.species.name),
        types: mon.getTypes(),
        name: mon.name,
        gender: mon.gender,
        hp: own ? mon.hp : Math.ceil((mon.hp / mon.maxhp) * 100),
        maxhp: own ? mon.maxhp : 100,
        level: mon.level,
        status: mon.status,
        hiddenWhileCharging: hiddenWhileCharging(mon),
        shiny: !!mon.set.shiny,
        fainted: !!mon.fainted || mon.hp <= 0,
        ...(mon.volatiles?.substitute ? { sub: true } : {}),
        ...(own && mon.set.rivalsRealHp ? { scaled: true } : {}),
      }
    : null;
// The log as the screen's list of things that happened (moves, hits, faints, switches, messages), as `side` sees them.
export function battleEvents(b, side, teammate = null) {
  // Quads already exposes exact ally HP in the active snapshot; match that
  // visibility for its public animation stream without revealing either foe.
  const exactHp = (actor) => actor === side || (teammate != null && actor === teammate);
  return b.log
      .flatMap((line, id) => {
        const parts = line.split("|");
        // Roar, Whirlwind, Dragon Tail and Circle Throw log "|drag|" instead of "|switch|" for the Pokémon pulled in; the
        // screen shows it entering exactly like a switch.
        if (parts[1] === "drag") parts[1] = "switch";
        const kind = parts[1];
        // A split HP line's exact branch is useful for the owner's bar, but
        // any new source-item name must come from the visible public branch.
        const publicParts = b.log[id - 1]?.startsWith("|split|") ? b.log[id + 1]?.split("|") || [] : parts;
        const publicItem = publicParts[1] === kind && publicParts[2] === parts[2] ? itemSource(publicParts) : null;
        if (kind === "-formechange")
          return [
            {
              id,
              kind: "form",
              actor: parts[2]?.slice(0, 2),
              actorSlot: parts[2]?.slice(2, 3),
              target: parts[2]?.slice(0, 2),
              targetSlot: parts[2]?.slice(2, 3),
              species: parts[3],
            },
          ];
        if (kind === "-weather") {
          if (parts.includes("[upkeep]")) return [];
          const weather = {
            SunnyDay: "The sunlight turned harsh!",
            RainDance: "It started to rain!",
            Hail: "It started to hail!",
            Sandstorm: "A sandstorm brewed!",
            none: "The weather returned to normal.",
          }[parts[2]];
          return weather ? [{ id, kind: "message", text: weather }] : [];
        }
        if (kind === "message" && parts[2])
          return [{ id, kind: "message", text: parts[2] }];
        // A multi-hit move says how many times it hit, as on the cartridge.
        if (kind === "-hitcount" && Number(parts[3]) > 0)
          return [{ id, kind: "message", text: `Hit ${Number(parts[3])} time(s)!` }];
        // Simulator split markers expose a private branch followed by the
        // public one. Held-item announcements use the public branch only.
        const itemProtocol = ["-enditem", "-activate", "-item"].includes(kind) || kind === "-start" && !!itemSource(parts);
        if (itemProtocol && b.log[id - 1]?.startsWith("|split|")) return [];
        const activation = itemProtocol ? heldItemActivation(b.log, id, parts) : null;
        if (activation) return [activation];
        // The substitute doll: it appears (on its move), takes hits, and breaks. The screen draws it from these events.
        const subPhase =
          /^(move: )?Substitute$/.test(parts[3] || "") &&
          { "-start": "start", "-end": "end", "-activate": parts.includes("[damage]") ? "hit" : null }[kind];
        if (subPhase)
          return [
            {
              id,
              kind: "sub",
              phase: subPhase,
              actor: parts[2]?.slice(0, 2),
              actorSlot: parts[2]?.slice(2, 3),
              target: parts[2]?.slice(0, 2),
              targetSlot: parts[2]?.slice(2, 3),
              text: statusNarration(parts, side) || (subPhase === "start" ? `${parts[2]?.split(": ")[1]} made a SUBSTITUTE!` : null),
            },
          ];
        // Look only inside the current action; a failure on a later actor belongs to that move.
        const followingAction = () => {
          const following = [];
          for (let i = id + 1; i < b.log.length; i++) {
            const next = b.log[i].split("|");
            if (["move", "switch", "drag", "faint", "turn", "upkeep"].includes(next[1])) break;
            following.push(next);
          }
          return following;
        };
        const directDamage = next => next[1] === "-damage" && !next.some(v => v.startsWith("[from]"));
        const failedResult = next => ["-fail", "-miss", "-immune"].includes(next[1]);
        // A genuine charging turn emits -prepare but no -anim. Sunlight
        // and Power Herb also emit -prepare, followed by -anim and an
        // immediate release in the SAME action. Do not announce that as
        // a pending attack or lose the real target from the -anim line.
        if (kind === "-prepare") {
          const immediate=followingAction().some(next=>next[1]==="-anim"&&next[2]===parts[2]&&next[3]===parts[3]);
          if(immediate)return [];
          const text=statusNarration(parts,side);
          return text?[{id,kind:"message",actor:parts[2]?.slice(0,2),actorSlot:parts[2]?.slice(2,3),text}]:[];
        }
        let preparing = false, immediateRelease = false;
        if (kind === "move") {
          // Two-turn moves mark the charge action [still] and emit -prepare. This is
          // a real first-turn animation, even though it does not damage a target yet.
          // Bide uses -start instead, and releases through -end rather than a move line.
          const check = parts.includes("[still]") || parts[3] === "Bide";
          if (check) {
            const following = followingAction();
            preparing = following.some(next => next[2] === parts[2] && (
              next[1] === "-prepare" || (parts[3] === "Bide" && next[1] === "-start" && next[3] === "move: Bide")
            ));
            if(preparing && parts[3]!=="Bide"){
              const release=following.find(next=>next[1]==="-anim"&&next[2]===parts[2]&&next[3]===parts[3]);
              if(release){preparing=false;immediateRelease=true;parts[4]=release[4]||parts[4];}
            }
            if (parts.includes("[still]") && !preparing && !immediateRelease &&
                !following.some(next => directDamage(next) || failedResult(next))) return [];
          }
        }
        // Bide's actual release and delayed attacks do not emit another move line.
        // Represent the damage as its own action, rather than swallowing it or attaching
        // it to the previous move. A delayed strike is anchored on the revealed victim;
        // the original caster need not still be on the field.
        if (kind === "-end" && !parts.includes("[silent]") &&
            ["move: Bide", "move: Future Sight", "move: Doom Desire"].includes(parts[3])) {
          const following = followingAction(), hit = following.find(directDamage);
          if (hit || following.some(failedResult)) {
            const move = parts[3].slice(6), delayed = move !== "Bide";
            const target = delayed ? parts[2] : hit?.[2] || parts[2];
            return [{ id, kind: "move", actor: parts[2]?.slice(0,2), actorSlot: parts[2]?.slice(2,3),
              target: target?.slice(0,2), targetSlot: target?.slice(2,3), move,
              targetType: "normal", targetName: target?.split(": ")[1], preparing: false,
              ...(delayed ? { delayed: true } : { bideRelease: true }) }];
          }
        }
        if (kind === "-activate" && parts[3] === "move: Bide")
          return [{ id, kind: "message", text: `${parts[2]?.startsWith(side) ? "" : "Foe "}${parts[2]?.split(": ")[1]?.toUpperCase() || "POKÉMON"} is storing energy!` }];
        // The usual status text is still safe if a private split does not
        // publicly attribute the status to its item. Never show two lines.
        if (kind === "-status" && id > 1 && b.log[id - 2]?.startsWith("|split|") &&
            b.log[id - 1].split("|")[1] === kind && b.log[id - 1].split("|")[2] === parts[2]) return [];
        const narrationParts = kind === "-status" && itemSource(parts) !== publicItem
          ? [...parts.filter(x => !x.startsWith("[from] item: ")), ...(publicItem ? ["[from] item: " + publicItem] : [])] : parts;
        const narration =
          {
            "-crit": "A critical hit!",
            "-supereffective": "It's super effective!",
            "-resisted": "It's not very effective…",
          }[kind] || statusNarration(narrationParts, side);
        if (narration) {
          const statusChange = ["-status","-curestatus"].includes(kind) && ["psn","tox","par","slp","frz","brn"].includes(parts[3])
            ? { side:parts[2]?.slice(0,2), slot:parts[2]?.slice(2,3), nick:parts[2]?.split(": ")[1], status:kind==="-status"?parts[3]:"" } : null;
          return [{ id, kind: "message", text: narration, ...(statusChange?{statusChange}:{}) }];
        }
        // The log carries each switch twice (the player's own view with exact
        // HP, then the public one); animate it once.
        if (
          kind === "switch" &&
          id > 0 &&
          (() => {
            const before = b.log[id - 1].split("|");
            return (before[1] === "switch" || before[1] === "drag") && before[2] === parts[2];
          })()
        )
          return [];
        // Same for damage: after a |split| marker the log carries the line twice (owner's view, then the public one).
        if (
          ["-damage", "-heal"].includes(kind) &&
          id > 1 &&
          b.log[id - 2].startsWith("|split|") &&
          (() => {
            const before = b.log[id - 1].split("|");
            return before[1] === kind && before[2] === parts[2];
          })()
        )
          return [];
        if (
          ![
            "move",
            "-damage",
            "-heal",
            "-miss",
            "-immune",
            "-fail",
            "faint",
            "switch",
          ].includes(kind)
        )
          return [];
        return [
          {
            id,
            kind,
            actor: parts[2]?.slice(0, 2),
            // The position letter ("a" left, "b" right in a double battle) of whoever acted and whoever it was aimed at.
            actorSlot: parts[2]?.slice(2, 3),
            targetSlot: kind === "move" ? parts[4]?.slice(2, 3) : parts[2]?.slice(2, 3),
            target:
              kind === "move" ? parts[4]?.slice(0, 2) : parts[2]?.slice(0, 2),
            move: kind === "move" ? parts[3] : undefined,
            // What the move is aimed at ("normal" for one chosen Pokémon, "allAdjacentFoes" for every foe...) and the name of the Pokémon
            // it was aimed at, so a battle with several foes can say "X used Move on Y!".
            ...(kind === "move" ? { targetType: Dex.moves.get(parts[3] || "")?.target, ...(isSequentialGen4Spread(b, (b.dex || Dex).moves.get(parts[3] || "")) ? { sequentialSpread: true } : {}), targetName: parts[4]?.split(": ")[1], preparing, ...(parts.includes("[still]") && !preparing && !immediateRelease ? { still: true } : {}) } : {}),
            // The target's HP right after this hit ("63/110"; a foe's is out of 100, as in the snapshot), so a turn with two
            // hits on one Pokémon can show each bar step instead of jumping to the end.
            ...(kind === "-heal" ? {
              ...damageHp(parts[3], exactHp(parts[2]?.slice(0, 2))),
              ...(publicItem && !priorItemConsumption(b.log, id, parts[2], publicItem) ? {
                residualText: `${itemActor(parts[2])}'s ${publicItem} restored HP!`
              } : {}),
            } : {}),
            ...(kind === "-damage" ? { ...damageHp(parts[3], exactHp(parts[2]?.slice(0, 2))), ...(parts.some((x) => x.startsWith("[from]")) ? { residual: true, residualText: residualNarration(itemSource(parts) !== publicItem ? [...parts.filter(x=>!x.startsWith("[from] item: ")),...(publicItem?["[from] item: "+publicItem]:[])] : parts, side) } : {}) } : {}),
            // Who came out, as the log says it ("Species, L50, M, shiny"), so the screen draws that Pokémon even when
            // the battle state has already moved on to the next one.
            details: kind === "switch" ? parts[3] : undefined,
            nick: kind === "switch" ? parts[2]?.split(": ")[1] : undefined,
            // Its HP as it came in (before anything that hit it later in the same turn), same form as a damage event.
            ...(kind === "switch" ? {...damageHp(parts[4], exactHp(parts[2]?.slice(0, 2))), ...(parts[4]?{statusAfter:String(parts[4]).match(/\b(psn|tox|par|slp|frz|brn)\b/)?.[1]||""}:{})} : {}),
          },
        ];
      })
      .slice(-80);
}
export function snapshot(b, side = "p1", foeSide = side === "p1" ? "p2" : "p1") {
  useBasePP(b);
  const s = b[side],
    enemy = b[foeSide];
  const a = s.active[0],
    e = enemy.active[0];
  return {
    side,
    // "doubles" puts two Pokémon on each side; selfActive/opponentActive list them by slot (left, right).
    format: isDoubles(b) ? "doubles" : "singles",
    ...(isDoubles(b)
      ? { selfActive: s.active.map((m) => activeView(m, true)), opponentActive: enemy.active.map((m) => activeView(m, false)) }
      : {}),
    party: s.pokemon.map((mon) => ({
      id: mon.set.rivalsId,
      ...nameView(mon.species.name),
      shiny: !!mon.set.shiny,
      hp: mon.hp,
      maxhp: mon.maxhp,
      fainted: mon.fainted,
      active: mon.isActive,
      // Their PP, for choosing which move an Ether goes on (this is your own side only).
      moves: mon.moveSlots.map((m) => ({ id: m.id, name: m.move, pp: m.pp, maxpp: m.maxpp })),
    })),
    events: battleEvents(b, side),
    turn: b.turn,
    ended: b.ended,
    winner: b.winner,
    waiting: choiceLocked(b, side),
    request: s.activeRequest,
    self: a
      ? {
          id: a.set.rivalsId,
          ...nameView(a.species.name),
          types: a.getTypes(),
          name: a.name,
          trainer: s.name,
          gender: a.gender,
          hp: a.hp,
          maxhp: a.maxhp,
          level: a.level,
          status: a.status,
          hiddenWhileCharging: hiddenWhileCharging(a),
          shiny: !!a.set.shiny,
          ...(a.volatiles?.substitute ? { sub: true } : {}),
          // Fighting at a level cap: the screen shows this level, with no EXP bar.
          ...(a.set.rivalsRealHp ? { scaled: true } : {}),
        }
      : null,
    // The other trainer's team as little balls: one per Pokémon, fainted or still able to fight (nothing else is shown).
    selfBalls: s.pokemon.map((m) => (m.fainted || m.hp <= 0 ? "fainted" : "ok")),
    opponentBalls: enemy.pokemon.map((m) => (m.fainted || m.hp <= 0 ? "fainted" : "ok")),
    opponent: e
      ? {
          id: e.set.rivalsId,
          ...nameView(e.species.name),
          types: e.getTypes(),
          name: e.name,
          trainer: enemy.name,
          gender: e.gender,
          hp: Math.ceil((e.hp / e.maxhp) * 100),
          maxhp: 100,
          level: e.level,
          status: e.status,
          hiddenWhileCharging: hiddenWhileCharging(e),
          shiny: !!e.set.shiny,
          ...(e.volatiles?.substitute ? { sub: true } : {}),
        }
      : null,
    log: b.log
      .filter((l) =>
        /^\|(message|move|faint|win|turn|-supereffective|-resisted|-crit|-status|cant|switch|drag)\|/.test(
          l,
        ),
      )
      .map((line) =>
        line.startsWith("|switch|") || line.startsWith("|drag|")
          ? line.split("|").slice(0, 4).join("|").replace(/^\|drag\|/, "|switch|")
          : line,
      )
      .slice(-20),
  };
}

// A double battle: the trainer chooses for both of its Pokémon at once (or both replacements after a faint).
function advanceDoublesAI(b) {
  for (let step = 0; step < 8; step++) {
    if (b.ended || !b.p2.activeRequest) return;
    const r = b.p2.activeRequest;
    let choice = null, itemSlots = [];
    if (r.forceSwitch) choice = chooseDoublesSendOuts(b);
    else if (r.active) ({ choice, itemSlots } = planDoublesTurn(b, b.rivalsAI || 0));
    else return;
    if (!choice || !chooseWithItems(b, "p2", choice, itemSlots)) {
      // The AI's own plan was not accepted: let the engine pick for it, so the player is never left waiting for an opponent
      // that will not play.
      b.p2.clearChoice?.();
      if (!b.choose("p2", "default")) return;
    }
    if (!b.p2.activeRequest?.forceSwitch) return;
  }
}
export function advanceAI(b) {
  if (isDoubles(b)) return advanceDoublesAI(b);
  // A trainer with several Pokémon may need to send out a replacement right
  // after its lead faints, so keep going while it is asked to switch.
  // `b.rivalsAI` holds the opponent's AI flags (shared/trainer-ai.js): none for a wild Pokémon, which picks any usable move.
  for (let step = 0; step < 8; step++) {
    if (b.ended || !b.p2.activeRequest) return;
    const r = b.p2.activeRequest;
    if (r.forceSwitch) {
      const i = chooseSendOut(b);
      if ((i < 0 || !b.choose("p2", `switch ${i}`)) && !b.choose("p2", "default")) return;
    } else if (r.active) {
      // A trainer (never a wild Pokémon) may take its Pokémon out instead of attacking: Emerald's ShouldSwitch; failing that
      // it may use an item from its bag; otherwise it attacks.
      const swap = b.rivalsAI ? shouldSwitch(b) : 0;
      const item = !swap && b.rivalsAI ? shouldUseItem(b) : -1;
      const turn = b.turn;
      if (swap && b.choose("p2", `switch ${swap}`)) {
        if (b.rivalsAI & AI.TOWER_MATCHUP) b.rivalsLastSwitchTurn = turn;
      } else if (item >= 0) useTrainerItem(b, item);
      else if (!b.choose("p2", `move ${chooseMove(b, b.rivalsAI || 0)}`)) {
        // A rejected AI choice must not strand the player’s already-submitted turn.
        if (!b.choose("p2", "default")) return;
      }
    } else return;
    if (!b.p2.activeRequest?.forceSwitch) return;
  }
}
