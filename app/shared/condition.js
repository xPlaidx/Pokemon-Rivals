import { idleAwayIds, idleSessions, campPokemonId } from "./idle-sessions.js";
import { syncSketchedMoves } from "./sketch.js";
import { toBattleHp, realHp } from "./level-scale.js";
import { gameDay } from "./reset-clock.js";
import { recordItemUse } from "./item-usage.js";
// Lasting HP and PP. After a battle a Pokémon keeps what it has left, then
// recovers in a straight line to full over 30 minutes (worked out from the
// clock whenever it is needed, so nothing runs while the app is closed). A
// fainted Pokémon stays down for the first 30 minutes, revives, and heals over
// a further 30. Simulated accounts are always at full strength.
import { valuesFor } from "./pokemon-details.js";
import { ownedMoves } from "./pokemon-growth.js";
import { catalog } from "./game-data.js";
import { useBasePP } from "./battle.js";
import { ensureItems, ITEMS } from "./items.js";

export const RECOVERY_MS = 30 * 60 * 1000;
// A status condition (burn, paralysis, poison, sleep, freeze) lasts for the
// first half of the 30 minutes a Pokémon needs to recover.
export const STATUS_MS = RECOVERY_MS / 2;
export const STATUS_NAMES = {
  par: "Paralyzed",
  brn: "Burned",
  psn: "Poisoned",
  tox: "Badly poisoned",
  slp: "Asleep",
  frz: "Frozen",
};
const ppMaxOf = (id, c) => ppWithUps(catalog.moves[id]?.pp ?? 5, c?.ppUps?.[id]);

function full(c, dex) {
  const maxhp = valuesFor(c, dex, false).stats.hp;
  const moves = ownedMoves(c);
  return {
    hp: maxhp,
    maxhp,
    pp: Object.fromEntries(moves.map((id) => [id, ppMaxOf(id, c)])),
    ppMax: Object.fromEntries(moves.map((id) => [id, ppMaxOf(id, c)])),
    fainted: false,
    downMs: 0,
    fullInMs: 0,
    status: null,
    statusMs: 0,
  };
}

// What a Pokémon has right now (including recovery since it was last saved).
export function conditionNow(c, now, dex, simulated = false) {
  return { ...conditionAt(c, now, dex, simulated), asOf: now };
}
// A condition as it was sent, brought forward to a later moment (so the screen
// counts down without asking the server again).
export function conditionLater(k, now) {
  if (!k || k.recoveryHeld || !k.asOf || now <= k.asOf) return k;
  const dt = now - k.asOf;
  // PP recovers on the same clock as HP, after the fainted recovery delay.
  if (k.pp && k.ppMax) {
    const healingMs = k.hp <= 0 ? Math.max(0, dt - (k.downMs || 0)) : dt;
    k = { ...k, pp: Object.fromEntries(Object.entries(k.pp).map(([id, pp]) =>
      [id, Math.min(k.ppMax[id] ?? pp, Math.floor(pp + (k.ppMax[id] ?? pp) * healingMs / RECOVERY_MS))])) };
  }
  if (k.hp <= 0 && k.downMs > 0) {
    if (dt < k.downMs) return { ...k, downMs: k.downMs - dt, fullInMs: Math.max(0, k.fullInMs - dt) };
    const progress = Math.min(1, (dt - k.downMs) / RECOVERY_MS);
    return { ...k, hp: Math.max(1, Math.floor(k.maxhp * progress)), fainted: false, downMs: 0, fullInMs: Math.max(0, k.fullInMs - dt) };
  }
  if (k.fullInMs > 0) {
    const fullInMs = Math.max(0, k.fullInMs - dt);
    return { ...k, hp: Math.min(k.maxhp, k.hp + Math.floor((k.maxhp * dt) / RECOVERY_MS)), fullInMs };
  }
  return k;
}
function conditionAt(c, now, dex, simulated = false) {
  const base = full(c, dex);
  const k = c.cond;
  // Simulated accounts are always at full strength, except a Pokémon the test tools fainted.
  if (!k || (simulated && !k.test && !k.hold)) return base;
  const max = base.maxhp;
  // Levelling up raises Max HP, and the new HP comes with it.
  let hp0 = Math.max(0, k.hp ?? max);
  if (k.maxhp && max > k.maxhp && hp0 > 0) hp0 += max - k.maxhp;
  hp0 = Math.min(max, hp0);
  // During a League run the clock is paused: nothing recovers until it ends.
  const elapsed = k.hold ? 0 : Math.max(0, now - k.at);
  const pp0 = Object.fromEntries(
    Object.keys(base.pp).map((id) => [id, Math.min(base.ppMax[id], k.pp?.[id] ?? base.ppMax[id])]),
  );
  const state = { ...base, pp: { ...pp0 }, ...(k.hold ? { recoveryHeld: true } : {}) };
  let progress; // how much of a full recovery has been earned
  if (hp0 <= 0) {
    if (elapsed < RECOVERY_MS) {
      return {
        ...state,
        hp: 0,
        fainted: true,
        downMs: RECOVERY_MS - elapsed,
        fullInMs: 2 * RECOVERY_MS - elapsed,
      };
    }
    progress = Math.min(1, (elapsed - RECOVERY_MS) / RECOVERY_MS);
    state.hp = Math.max(1, Math.floor(max * progress));
    state.fullInMs = Math.max(0, 2 * RECOVERY_MS - elapsed);
  } else {
    progress = Math.min(1, elapsed / RECOVERY_MS);
    state.hp = Math.min(max, Math.floor(hp0 + max * progress));
  }
  for (const id of Object.keys(state.pp))
    state.pp[id] = Math.min(
      state.ppMax[id],
      Math.floor(pp0[id] + state.ppMax[id] * progress),
    );
  if (hp0 > 0 && k.status && (k.hold || k.statusUntil > now)) {
    state.status = k.status;
    state.statusMs = k.hold ? STATUS_MS : k.statusUntil - now;
  }
  if (hp0 > 0) {
    const need = [
      ((max - state.hp) / max) * RECOVERY_MS,
      ...Object.keys(state.pp).map(
        (id) => ((state.ppMax[id] - state.pp[id]) / state.ppMax[id]) * RECOVERY_MS,
      ),
    ];
    state.fullInMs = Math.ceil(Math.max(...need));
  }
  return state;
}

const writeCond = (c, state, now, hold = false) => {
  const sleepTime = state.status === "slp" ? c.cond?.sleepTime : undefined;
  c.cond = {
    ...(sleepTime ? { sleepTime } : {}),
    ...(hold ? { hold: true } : {}),
    hp: state.hp,
    maxhp: state.maxhp,
    pp: { ...state.pp },
    at: now,
    ...(state.status ? { status: state.status, statusUntil: now + state.statusMs } : {}),
  };
};

// The battle team, in order, with Pokémon that can fight first. Throws when
// nobody is ready.
export function battleTeam(p, now, dex, region = null) {
  const away = awayIds(p);
  const all = p.teamIds.map((id) => p.party.find((c) => c.id === id)).filter(Boolean);
  // Pokémon on an idle expedition are away: they cannot be used in active play until they are back.
  // Pokémon above a region's level cap come along: they are scaled down in the battle itself (level-scale.js).
  const team = all.filter((c) => !away.has(c.id));
  if (!team.length && all.length)
    throw Error("Your Pokémon are out on an idle expedition. Use an Escape Rope to bring them home early, or wait for the four-hour timer.");
  if (p.simulated && !p.gymRun?.active) return team;
  const states = new Map(team.map((c) => [c.id, conditionNow(c, now, dex)]));
  const ready = team.filter((c) => states.get(c.id).hp > 0);
  if (!ready.length) {
    throw Error("Your party is fainted! Heal up before exploring");
  }
  return [...ready, ...team.filter((c) => states.get(c.id).hp <= 0)];
}

// Start a battle from what each Pokémon has now rather than from full.
export function applyConditionToBattle(b, p, now, dex) {
  if ((p.simulated && !p.gymRun?.active) || !b?.p1) return;
  useBasePP(b);
  for (const mon of b.p1.pokemon) {
    const c = p.party.find((x) => x.id === mon.set.rivalsId);
    if (!c) continue;
    const st = conditionNow(c, now, dex);
    mon.hp = toBattleHp(mon, st.hp, st.maxhp);
    if (st.hp <= 0) {
      mon.fainted = true;
      mon.status = "fnt";
    }
    if (st.status && st.hp > 0) {
      mon.status = st.status;
      mon.statusState = {
        id: st.status,
        target: mon,
        // The sleep counter carries over from the last battle (a fresh sleep always lasts at most 4 missed turns).
        ...(st.status === "slp" ? { time: Math.max(1, Math.min(5, c.cond?.sleepTime || 2)), startTime: 2 } : {}),
        ...(st.status === "tox" ? { stage: 1 } : {}),
      };
    }
    for (const slot of new Set([...mon.moveSlots, ...mon.baseMoveSlots]))
      if (st.pp[slot.id] != null) slot.pp = Math.max(0, Math.min(slot.maxpp, st.pp[slot.id]));
  }
  b.p1.pokemonLeft = b.p1.pokemon.filter((m) => !m.fainted).length;
  if (b.requestState && !b.ended) b.makeRequest(b.requestState);
}

// After every action, copy what the battle did to the team into the save.
export function syncConditionFromBattle(p, entry, now = Date.now()) {
  if (["wild", "trainer", "tower"].includes(entry?.kind)) syncSketchedMoves(p, entry.battle?.p1);
  if ((p.simulated && !p.gymRun?.active) || !entry?.battle?.p1) return;
  if (!["wild", "trainer"].includes(entry.kind)) return;
  for (const mon of entry.battle.p1.pokemon) {
    const c = p.party.find((x) => x.id === mon.set.rivalsId);
    if (!c) continue;
    const pp = Object.fromEntries(mon.moveSlots.map((s) => [s.id, s.pp]));
    const real = realHp(mon);
    if (mon.hp <= 0 || mon.fainted) {
      // Keep the original fall time while it stays down.
      // (A Pokémon whose 30 minutes down are over has revived, so a new faint starts a new clock.)
      const stillDown = c.cond && c.cond.hp === 0 && (c.cond.hold || now - c.cond.at < RECOVERY_MS);
      if (!stillDown) c.cond = { hp: 0, maxhp: real.maxhp, pp, at: now, ...(holding(p, c) ? { hold: true } : {}) };
      continue;
    }
    // A status keeps its original end time while it stays the same one.
    const status = mon.status && mon.status !== "fnt" ? mon.status : null;
    const statusUntil =
      status && c.cond?.status === status && c.cond.statusUntil > now
        ? c.cond.statusUntil
        : now + STATUS_MS;
    c.cond = {
      ...(holding(p, c) ? { hold: true } : {}),
      hp: real.hp,
      maxhp: real.maxhp,
      pp,
      at: now,
      ...(status ? { status, statusUntil } : {}),
      // Turns of sleep left, so the next battle does not start the count again.
      ...(status === "slp" && mon.statusState?.time ? { sleepTime: mon.statusState.time } : {}),
    };
  }
}

// Items used from the Bag between battles.
export const HEAL_ITEMS = {
  potion: { hp: 20 },
  superpotion: { hp: 50 },
  hyperpotion: { hp: 120 },
  freshwater: { hp: 50 },
  sodapop: { hp: 60 },
  lemonade: { hp: 80 },
  moomoomilk: { hp: 100 },
  revive: { revive: 0.5 },
  maxrevive: { revive: 1 },
  revivalherb: { revive: 1 },
  ether: { pp: 10, one: true },
  elixir: { pp: 10 },
  maxelixir: { pp: "all" },
  sacredash: { party: "revive" },
  centervoucher: { party: "all" },
  fullheal: { cure: true },
  antidote: { cure: "psn" },
  paralyzeheal: { cure: "par" },
  awakening: { cure: "slp" },
  burnheal: { cure: "brn" },
  iceheal: { cure: "frz" },
  maxpotion: { hp: 9999 },
  fullrestore: { hp: 9999, cure: true },
  maxether: { pp: "all", one: true },
  ppup: { ppUp: 1, one: true },
  ppmax: { ppUp: 3, one: true },
  repel: { repel: 10, party: "repel" },
  superrepel: { repel: 20, party: "repel" },
  maxrepel: { repel: 25, party: "repel" },
};
// A status cure matches the condition (an Antidote also cures bad poison); `true` cures anything.
export const curesStatus = (cure, status) => !!status && (cure === true || cure === status || (cure === "psn" && status === "tox"));
export const MAX_PP_UPS = 3;
// FireRed's PP with PP Ups: base PP plus a fifth of it per PP Up (pokemon.c CalculatePPWithBonus).
export const ppWithUps = (base, ups = 0) => base + Math.floor((base * Math.min(MAX_PP_UPS, ups)) / 5);
export function healOutsideBattle(p, body, dex, now = Date.now()) {
  if(body?.id && body.id===campPokemonId(p)) throw Error("Collect this Pokémon from Training Camp first.");
  if(body?.id && awayIds(p).has(body.id)) throw Error("Bring this Pokémon home from its expedition first.");
  ensureItems(p);
  if (heldByNurse(body.item)) throw Error("Nurse Joy uses your vouchers when you visit the Pokémon Center.");
  const rule = HEAL_ITEMS[body.item];
  if (!rule) throw Error("Choose a healing item.");
  if (!(p.items?.[body.item] > 0)) throw Error("You do not have that item.");
  // Repels: the next explores skip wild Pokémon weaker than the lead (see repelMinLevel).
  if (rule.repel) {
    if ((p.repel?.left || 0) > 0) throw Error(`Your ${ITEMS[p.repel.item]?.name || "Repel"} is still working (${p.repel.left} explores left).`);
    p.repel = { left: rule.repel, item: body.item };
    p.items[body.item]--;
    recordItemUse(p, body.item);
    return;
  }
  // PP Up / PP Max: a permanent change, so it works on simulated saves too.
  if (rule.ppUp) {
    const c = p.party.find((x) => x.id === body.id);
    if (!c) throw Error("Choose a Pokémon.");
    if (!ownedMoves(c).includes(body.move)) throw Error("Choose a move.");
    c.ppUps ??= {};
    const now = c.ppUps[body.move] || 0;
    if (now >= MAX_PP_UPS) throw Error("That move's PP can't go any higher.");
    c.ppUps[body.move] = Math.min(MAX_PP_UPS, now + rule.ppUp);
    p.items[body.item]--;
    recordItemUse(p, body.item);
    return;
  }
  if (p.simulated && !p.gymRun?.active) throw Error("Simulated accounts are always at full strength.");
  if (rule.party) {
    const away=awayIds(p);
    if(!p.party.some(c=>!away.has(c.id)))throw Error("No Pokémon are available to heal.");
    for (const c of p.party) {
      if(away.has(c.id))continue;
      const st = conditionNow(c, now, dex);
      if (rule.party === "all" || st.hp <= 0) c.cond = undefined;
    }
  } else {
    const c = p.party.find((x) => x.id === body.id);
    if (!c) throw Error("Choose a Pokémon.");
    const st = conditionNow(c, now, dex);
    if (rule.cure && !rule.hp) {
      if (!st.status) throw Error("That Pokémon has no status condition.");
      if (!curesStatus(rule.cure, st.status)) throw Error("It won't have any effect.");
      st.status = null;
      st.statusMs = 0;
    } else if (rule.hp) {
      if (st.hp <= 0) throw Error("That Pokémon has fainted. Use a Revive.");
      const cures = rule.cure && curesStatus(rule.cure, st.status);
      if (st.hp >= st.maxhp && !cures) throw Error("That Pokémon is already at full HP.");
      st.hp = Math.min(st.maxhp, st.hp + rule.hp);
      if (cures) {
        st.status = null;
        st.statusMs = 0;
      }
    } else if (rule.revive) {
      if (st.hp > 0) throw Error("That Pokémon has not fainted.");
      st.hp = Math.max(1, Math.ceil(st.maxhp * rule.revive));
    } else if (rule.pp) {
      if (st.hp <= 0) throw Error("That Pokémon has fainted. Use a Revive.");
      const ids = rule.one ? [body.move] : Object.keys(st.pp);
      if (rule.one && !(body.move in st.pp)) throw Error("Choose a move.");
      let changed = false;
      for (const id of ids) {
        const next = rule.pp === "all" ? st.ppMax[id] : Math.min(st.ppMax[id], st.pp[id] + rule.pp);
        if (next !== st.pp[id]) changed = true;
        st.pp[id] = next;
      }
      if (!changed) throw Error("Its moves are already full.");
    }
    writeCond(c, st, now, holding(p, c));
  }
  p.items[body.item]--;
  recordItemUse(p, body.item);
}

// The ids of Pokémon that are out on an idle expedition right now.
// An expedition started with a chosen team (`away`) sends only those; one started without it (an older app) sends everyone.
// True while a Pokémon is still fainted (it has not recovered yet). Fainted Pokémon earn no EXP.
export function isFaintedNow(c, now = Date.now(), simulated = false) {
  const k = c?.cond;
  if (!k || (simulated && !k.test && !k.hold)) return false;
  if (Math.max(0, k.hp ?? 1) > 0) return false;
  return k.hold || now - k.at < RECOVERY_MS;
}
export const awayIds = (p) => idleAwayIds(p);
// Recovery is paused for everyone during a League run, and for the Pokémon that are out on an idle expedition (they heal when it ends).
export const holding = (p, c) => {
  return !!(p.gymRun?.active || p.leagueRun?.active || idleSessions(p).some(idle => !idle.away || (c && idle.away.includes(c.id))));
};
// Freeze the Pokémon that are leaving on an idle expedition as they are right now (the rest keep recovering).
export function freezeCondition(p, now, dex, ids) {
  if (p.simulated && !p.gymRun?.active) return;
  for (const c of p.party || []) {
    if (ids && !ids.includes(c.id)) continue;
    const st = conditionNow(c, now, dex);
    const hurt =
      st.hp < st.maxhp ||
      st.status ||
      Object.keys(st.pp).some((id) => st.pp[id] < st.ppMax[id]);
    if (!hurt) continue;
    writeCond(c, st, now, true);
  }
}
// Resume recovery only if no remaining activity is holding this Pokémon.
export function releaseConditionHold(p, now = Date.now()) {
  for (const c of p.party || []) {
    if (!c.cond?.hold || holding(p, c)) continue;
    const { hold, ...rest } = c.cond;
    c.cond = {
      ...rest,
      at: now,
      ...(rest.status ? { statusUntil: now + STATUS_MS } : {}),
    };
  }
}
// Restore the collection when a League run starts, except Pokémon that are away.
export function healWholeParty(p, except = new Set()) {
  for (const c of p.party || []) if (!except.has(c.id)) c.cond = undefined;
}

// The first Pokémon Center visit each day (midnight Central) is free. Later visits use a Pokémon Center Voucher if you
// have one, and otherwise cost 1 expedition ticket.
export const CENTER_TICKETS = 1;
export const CENTER_VOUCHER = "centervoucher";
// What the next visit costs: "free", "voucher" or "ticket".
export const centerPayment = (p, now = Date.now()) =>
  centerFreeToday(p, now) ? "free" : p?.items?.[CENTER_VOUCHER] > 0 ? "voucher" : "ticket";
// Nurse Joy holds your vouchers: they are never in the Bag, and only a Center visit spends one (so none while it is closed).
export const heldByNurse = (id) => id === CENTER_VOUCHER;
const centerDay = gameDay;
export const centerFreeToday = (p, now = Date.now()) => !p?.simulated && p?.centerFree?.day !== centerDay(now);
// Pokémon Center service heals only the active party that is currently home.
export function healAtCenter(p, dex, now = Date.now()) {
  if (p.gymRun?.active) throw Error("Leave your Gym run before visiting the Pokémon Center.");
  if (p.simulated) throw Error("Your party is already at full strength.");
  const payment = centerPayment(p, now);
  if (payment === "ticket" && (!Number.isFinite(p.tickets) || p.tickets < CENTER_TICKETS)) throw Error(`You need ${CENTER_TICKETS} expedition ticket.`);
  const away = p.idleExpedition && !p.idleExpedition.away
    ? new Set(p.party.map(c => c.id)) : awayIds(p);
  const team = (p.teamIds || []).map(id => p.party.find(c => c.id === id)).filter(c => c && !away.has(c.id));
  if (!team.length) throw Error("No party Pokémon are available to heal.");
  const needsHealing = team.some(c => {
    const st = conditionNow(c, now, dex);
    return st.hp < st.maxhp || st.status || Object.keys(st.pp).some(id => st.pp[id] < st.ppMax[id]);
  });
  if (!needsHealing) throw Error("Your party is already at full strength.");
  for (const c of team) c.cond = undefined;
  if (payment === "free") p.centerFree = { day: centerDay(now) };
  else if (payment === "voucher") {
    p.items[CENTER_VOUCHER]--;
    recordItemUse(p, CENTER_VOUCHER);
  } else {
    p.tickets -= CENTER_TICKETS;
    recordItemUse(p, "ticket", CENTER_TICKETS);
  }
}
