// Read-only observation of the simulator. Never modify a choice, HP, or the
// battle log. Track only Pokémon that actually appeared and moves they showed.
import { splitForm } from "./forms.js";
import { armGen4Spread } from "./gen4-spread.js";

const totals = () => ({ damageDealt: 0, damageTaken: 0, knockouts: 0, hpRestored: 0, criticalHits: 0 });
const PUBLIC = "percent";
const armed = new WeakSet();
const instrumented = new WeakSet();
const moveKey = name => String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const install = (object, method, wrapper) => {
  const original = object[method].bind(object);
  Object.defineProperty(object, method, { value: wrapper(original), configurable: true, writable: true });
};
const rowOf = (b, mon) => mon && b.rivalsBreakdown?.rows[mon.rivalsBreakdownId];
const deltaHP = (b, mon, from, to) => b.rivalsBreakdown.hpUnit === PUBLIC
  ? Math.abs(Math.ceil(100 * from / mon.maxhp) - Math.ceil(100 * to / mon.maxhp))
  : Math.abs(from - to);
const relevantMove = (row, effect) => effect?.effectType === "Move"
  ? row.moves.find(m => moveKey(m.name) === moveKey(effect.name))
  : undefined;

function trackPokemon(b, mon) {
  if (instrumented.has(mon)) return;
  instrumented.add(mon);
  const sourceRow = source => source?.battle === b ? rowOf(b, source) : null;
  const damage = (d, before, source, effect) => {
    if (!d) return;
    const row = rowOf(b, mon);
    const value = deltaHP(b, mon, before, mon.hp);
    row.stats.damageTaken += value;
    const actor = sourceRow(source);
    if (!actor || source === mon || source.isAlly(mon)) return;
    actor.stats.damageDealt += value;
    actor.impact += value * (b.rivalsBreakdown.hpUnit === PUBLIC ? 1 : 100 / mon.maxhp);
    const move = relevantMove(actor, effect);
    if (move) {
      move.hits++;
      move.damage += value;
      const hit = effect.moveHitData?.[mon.getSlot()];
      if (hit?.crit) actor.stats.criticalHits++;
      if (hit?.typeMod > 0) move.superEffective++;
      else if (hit?.typeMod < 0) move.resisted++;
    }
  };
  install(mon, "damage", original => (amount, source, effect, ...rest) => {
    const before = mon.hp;
    const result = original(amount, source, effect, ...rest);
    damage(result, before, source, effect);
    return result;
  });
  install(mon, "faint", original => (source, effect, ...rest) => {
    const queued = mon.faintQueued || mon.fainted;
    const before = mon.hp;
    const result = original(source, effect, ...rest);
    if (!queued && mon.faintQueued) {
      // Ordinary damage calls faint after reaching 0 HP. Direct effects (like
      // Perish Song) can also faint from positive HP; don't double-count either.
      if (before > 0) damage(result, before, source, effect);
      const actor = sourceRow(source);
      if (actor && source !== mon && !source.isAlly(mon)) {
        actor.stats.knockouts++;
        actor.impact += 35;
      }
    }
    return result;
  });
  install(mon, "heal", original => (amount, source, effect, ...rest) => {
    const before = mon.hp;
    const result = original(amount, source, effect, ...rest);
    if (result > 0) {
      // Drain's source is the opponent whose HP was drained, not the healer.
      const actor = (effect?.id !== "drain" && source?.isAlly?.(mon) && sourceRow(source)) || rowOf(b, mon);
      const value = deltaHP(b, mon, before, mon.hp);
      actor.stats.hpRestored += value;
      actor.impact += value * (b.rivalsBreakdown.hpUnit === PUBLIC ? 0.7 : 70 / mon.maxhp);
    }
    return result;
  });
}
function markTurn(b, mon) {
  const row = rowOf(b, mon);
  if (row && mon?.hp > 0 && b.turn > row.lastTurn) {
    row.lastTurn = b.turn;
    row.stats.fieldTurns++;
  }
}
function showPokemon(b, mon) {
  const state = b.rivalsBreakdown;
  if (!state.sides.includes(mon?.side?.id)) return;
  if (!rowOf(b, mon)) {
    const id = `${mon.side.id}-seen-${state.rows.length}`;
    // Keep the ephemeral identity across guest suspend/resume and switches;
    // simulator positions are not stable roster slots.
    mon.rivalsBreakdownId = state.rows.length;
    const { species, form } = splitForm(mon.species.name);
    state.rows.push({ id, side: mon.side.id, species, ...(form !== undefined ? { form } : {}),
      name: mon.name, ...(mon.gender ? { gender: mon.gender } : {}), shiny: !!mon.set.shiny, stats: { ...totals(), fieldTurns: 0 },
      moves: [], lastTurn: 0, impact: 0 });
    trackPokemon(b, mon);
  }
  if (b.rivalsBreakdown.turns === b.turn) markTurn(b, mon);
}
export function armBattleBreakdown(b, { hpUnit = "hp", sides = ["p1", "p2"], restore = false, trackSuccessfulMoves = false } = {}) {
  // All live and restored multiplayer instances enter through this
  // shared setup; separate mechanics from the observer below.
  armGen4Spread(b);
  if (!b || armed.has(b) || (restore && !b.rivalsBreakdown)) return b;
  b.rivalsBreakdown ??= { hpUnit, sides, rows: [], turns: 0, ...(trackSuccessfulMoves?{trackSuccessfulMoves:true}:{}) };
  if(b.rivalsBreakdown.trackSuccessfulMoves&&b.actions?.useMove){
    // Observe the simulator's actual move outcome, not merely a selected
    // button, PP spend, or log line. NOT_FAIL/null (no effect) is excluded.
    install(b.actions,"useMove",original=>(move,pokemon,...args)=>{
      const result=original(move,pokemon,...args);
      if(result===true&&pokemon?.moveThisTurnResult===true){
        const row=rowOf(b,pokemon),name=typeof move==="string"?b.dex.moves.get(move).name:move?.name;
        const used=row?.moves.find(m=>moveKey(m.name)===moveKey(name));
        if(used)used.successfulUses=(used.successfulUses||0)+1;
      }
      return result;
    });
  }
  armed.add(b);
  for (const side of b.sides) for (const mon of side?.pokemon || []) if (rowOf(b, mon)) trackPokemon(b, mon);
  install(b, "add", original => (...args) => {
    const [kind, mon] = args;
    const result = original(...args);
    if (kind === "switch" || kind === "drag") showPokemon(b, mon);
    if (kind === "-immune" && mon?.side && b.activePokemon) {
      const actor = rowOf(b, b.activePokemon);
      const move = actor && relevantMove(actor, b.activeMove);
      if (move) move.immune++;
    }
    return result;
  });
  install(b, "runAction", original => (...args) => {
    if (args[0]?.choice === "beforeTurn" && b.turn > b.rivalsBreakdown.turns) {
      b.rivalsBreakdown.turns = b.turn;
      for (const side of b.sides) for (const mon of side?.active || []) markTurn(b, mon);
    }
    return original(...args);
  });
  install(b, "addMove", original => (...args) => {
    const [kind, mon, name] = args;
    const result = original(...args);
    const row = kind === "move" && rowOf(b, mon);
    if (row && typeof name === "string") {
      let move = row.moves.find(m => m.name === name);
      if (!move) {
        move = { name, uses: 0, hits: 0, damage: 0, superEffective: 0, resisted: 0, immune: 0,
          ...(b.dex.moves.get(name).category === "Status" ? { support:true } : {}) };
        row.moves.push(move);
      }
      move.uses++;
    }
    return result;
  });
  return b;
}

export function battleBreakdown(b) {
  const state = b?.rivalsBreakdown;
  if (!b?.ended || !state?.rows.some(row => row.moves.length || row.impact || row.stats.damageTaken)) return undefined;
  const teams = state.sides.flatMap(side => {
    const trainer = b[side]?.name;
    const rows = state.rows.filter(row => row.side === side);
    if (!trainer || !rows.length) return [];
    const stats = totals();
    let best;
    for (const row of rows) {
      for (const key of Object.keys(stats)) stats[key] += row.stats[key];
      if (row.impact > (best?.impact || 0)) best = row;
    }
    return [{ trainer, pokemon: rows.map(({ side, lastTurn, impact, ...publicRow }) => publicRow),
      stats, ...(best ? { mvp: best.id } : {}) }];
  });
  return { hpUnit: state.hpUnit, turns: state.turns, teams };
}

// Only local PvE result entry points call this. Never attach it to a room or
// a live match: starting held items are deliberately more revealing than
// the standard friend battle breakdown.
export function opponentRecap(entry) {
  const b = entry?.battle, state = b?.rivalsBreakdown;
  const allowed = (entry?.kind === "tower" && !entry.facility) ||
    (entry?.kind === "tournament" && entry.tournament && !entry.tournament.friend);
  if (!allowed || !b?.ended || !state?.rows) return undefined;
  const pokemon = (b.p2?.pokemon || []).flatMap(mon => {
    const row = rowOf(b, mon);
    if (!row || row.side !== "p2") return [];
    const item = b.dex.items.get(mon.set?.item || "");
    const { id, species, name, form, gender, shiny } = row;
    return [{ id, species, name, form, gender, shiny,
      item: item.exists && item.id ? { id: item.id, name: item.name } : null,
      moves: row.moves.filter(m => m.uses > 0).map(m => m.name) }];
  }).sort((a,b) => Number(a.id.split("-").at(-1)) - Number(b.id.split("-").at(-1)));
  return pokemon.length ? { trainer:b.p2.name, pokemon } : undefined;
}
