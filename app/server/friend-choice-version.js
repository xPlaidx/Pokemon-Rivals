// An opaque optimistic concurrency token. A choice belongs to the currently
// displayed decision, not merely a numeric target slot. Never include an
// opponent's private roster IDs in the response.
import { createHash, randomUUID } from "node:crypto";
const identities = new WeakMap();
const identity = object => {
  if (!object) return null;
  if (!identities.has(object)) identities.set(object, randomUUID());
  return identities.get(object);
};
export function friendChoiceVersion(battle, side) {
  const request = battle[side]?.activeRequest;
  const active = battle.sides.map(s => (s.active || []).map(mon => mon && [
    identity(mon), mon.name, mon.species?.name, !!mon.fainted, mon.hp <= 0,
  ]));
  return createHash("sha256").update(JSON.stringify([
    identity(battle), side, battle.turn, battle.requestState, request, active,
  ])).digest("hex");
}
export const staleFriendChoice = (battle, side, version) =>
  version !== undefined && version !== friendChoiceVersion(battle, side);
