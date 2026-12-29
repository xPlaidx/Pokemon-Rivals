// A pending entry is a room whose lineup this trainer has actually locked.
// Never infer a new entry merely from an historical or restored battle.
export function liveReadyRoom(room) {
  return !!(room?.lobbyFormat && !room.cancelled && room.started && room.battle && !room.battle.ended);
}
export function awaitingFriendRoom(room, trainer) {
  return !!(room?.lobbyFormat && !room.cancelled && !room.started &&
    Array.isArray(room.consent) && room.consent.includes(trainer));
}
export function friendEntryDisposition({ ready, page, overlay, hidden, busy, occupied, prompted }) {
  if (!ready) return "wait";
  if (hidden || busy || occupied || overlay) return "wait";
  return page === "friends" && !prompted ? "enter" : "offer";
}
