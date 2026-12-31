export const interrupted = () => Object.assign(Error("The server response was interrupted. Check your current game before repeating an action."), { interrupted: true });
const profile = p => Array.isArray(p?.party) && Array.isArray(p.teamIds) && typeof p.name === "string";
const arena = b => typeof b?.kind === "string" && Array.isArray(b.party) && typeof b.ended === "boolean";

export function verifyPayload(path, read, value) {
  if (read && path === "battle" && value === null) return;
  if (value == null ||
      ((path === "me" || path === "pokemon/favorite") && !profile(value)) ||
      (read && path === "battle" && !arena(value)) ||
      (/^pyramid(?:\/(?:start|action))?$/.test(path) && (!profile(value.player) || !value.player.tower?.pyramid || (value.battle!=null && (!arena(value.battle)||value.battle.tower?.facility!=="pyramid")))) ||
      (["move", "catch"].includes(path) && (!profile(value.player) ||
        !(path === "catch" && value.caught && value.battle === null || arena(value.battle)))) ||
      (/^rooms\/[^/]+\/move$/.test(path) && (value.id !== path.split("/")[1] || !value.battle))) {
    throw interrupted();
  }
}

// Only caller-selected reads. A wake, navigation or login change invalidates a delayed attempt.
export async function readOnceMore(read, current) {
  try { return await read(); }
  catch (error) {
    if (!error.interrupted && ![502,503,504].includes(error.status)) throw error;
    if (!current()) throw error;
    await new Promise(resolve => setTimeout(resolve, 130 + Math.floor(Math.random()*170)));
    if (!current()) throw error;
    const value = await read();
    if (!current()) throw error;
    return value;
  }
}
