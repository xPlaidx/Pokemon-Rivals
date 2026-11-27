// Oak project cards the player has put away, remembered on this device. Hiding only changes what the Lab shows:
// the project keeps its points and can still be brought back.
const KEY = "rivals.labHidden";
export function readHidden(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
export function setHidden(id, hidden, storage = globalThis.localStorage) {
  const next = readHidden(storage).filter((x) => x !== id);
  if (hidden) next.push(id);
  try {
    storage.setItem(KEY, JSON.stringify(next));
  } catch {}
  return next;
}
