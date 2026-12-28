import { idleSessions } from "../shared/idle-sessions.js";
// What the iPhone widgets show. The app hands the phone a small summary whenever it changes; the widgets only ever read
// that, so they show the game as it was when the app was last open (countdowns keep running on their own).
// An egg's species is never included: widgets must not spoil what is inside.
import { eggStatus, eggSpeedFor, incubatorSlots, shinySlotIndex } from "../shared/eggs.js";
import { areaFor } from "../shared/expeditions.js";
import { speciesLabel } from "../shared/game-data.js";
import { experienceProgress } from "../shared/pokemon-growth.js";
import { spriteKey, preferredSpriteStyle, spriteName } from "./sprites.js";

const sprite = (c) => `sprites/${spriteKey(spriteName(c, true), { shiny: !!c.shiny, style: preferredSpriteStyle() })}.png`;
export const eggImage = (egg) =>
  egg.special
    ? "art/special-eggs/tall-egg.png"
    : `emerald/eggs/tall-egg${["uncommon", "rare", "legendary"].includes(egg.tier) ? `-${egg.tier}` : ""}.png`;
const nameOf = (c) => c.nickname || speciesLabel(c.species);

export function widgetSnapshot(p, now = Date.now()) {
  if (!p) return { v: 1, signedIn: false, images: [] };
  const eggs = p.eggs?.list || [];
  const incubators = Array.from({ length: incubatorSlots(p) }, (_, slot) => {
    const egg = eggs.find((e) => e.since != null && e.slot === slot);
    const shiny = slot === shinySlotIndex(p);
    if (!egg) return { empty: true, shiny };
    // Taken from when the egg went in, not from "now", so an unchanged egg gives an unchanged summary.
    const speed = eggSpeedFor(p, egg);
    const atStart = eggStatus(egg, egg.since, speed);
    const readyAt = Math.round(egg.since + atStart.remainingMs / speed);
    return { empty: false, shiny, image: eggImage(egg), startedAt: Math.round(readyAt - egg.needMs / speed), readyAt };
  });
  const team = (p.teamIds || []).map((id) => p.party.find((c) => c.id === id)).filter(Boolean);
  const lead = team[0];
  const partner = lead
    ? {
        name: nameOf(lead),
        species: speciesLabel(lead.species),
        level: lead.level,
        progress: Math.round(Math.max(0, Math.min(100, experienceProgress(lead) || 0))) / 100,
        shiny: !!lead.shiny,
        image: sprite(lead),
        team: team.slice(1, 6).map((c) => ({ name: nameOf(c), level: c.level, image: sprite(c) })),
      }
    : null;
  const sessions = idleSessions(p).sort((a,b)=>a.endsAt-b.endsAt);
  const out = sessions[0];
  const returned = !out && p.idleSummary && !p.idleSummary.acknowledged;
  const expedition = {
    state: out ? "out" : returned ? "returned" : "none",
    area: out || returned ? (areaFor((out || p.idleSummary).region)?.name || "") + (sessions.length>1 ? " + 1" : "") : "",
    startedAt: out?.startedAt || 0,
    endsAt: out?.endsAt || 0,
    team: (out?.team || []).slice(0, 6).map((c) => ({ name: nameOf(c), level: c.level, image: sprite(c) })),
    tickets: p.tickets || 0,
  };
  const waiting = eggs.filter((e) => e.since == null).length;
  const images = [
    ...new Set(
      [
        ...incubators.map((e) => e.image),
        partner?.image,
        ...(partner?.team || []).map((c) => c.image),
        ...expedition.team.map((c) => c.image),
      ].filter(Boolean),
    ),
  ];
  return { v: 1, signedIn: true, eggs: { incubators, waiting }, expedition, partner, images };
}

let sent = "";
export function syncWidgets(p, bridge = globalThis.window?.webkit?.messageHandlers?.rivalsWidgets) {
  if (!bridge) return false;
  try {
    // Nothing to clear before the first sign-in: keep whatever the widgets already have while the game loads.
    if (!p && !sent) return false;
    const snapshot = widgetSnapshot(p);
    const text = JSON.stringify(snapshot);
    if (text === sent) return false;
    sent = text;
    bridge.postMessage(snapshot);
    return true;
  } catch {
    return false;
  }
}
