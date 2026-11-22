import { useEffect, useState } from "react";
const EVENT = "rivals:item-seen";
const keyFor = p => `rivals.itemsSeen.v1:${p?.guest ? 'guest' : 'account'}:${p?.trainerId || p?.name || 'trainer'}`;
const read = p => {
  try { const value = JSON.parse(localStorage.getItem(keyFor(p))); return Array.isArray(value) ? value : []; }
  catch { return []; }
};
export function markItemSeen(p, id) {
  if (!p || !id) return;
  const seen = read(p);
  if (seen.includes(id)) return;
  try { localStorage.setItem(keyFor(p), JSON.stringify([...seen, id])); } catch {}
  window.dispatchEvent(new Event(EVENT));
}
export function useItemNewness(p) {
  const [, update] = useState(0);
  useEffect(() => {
    const refresh = () => update(n => n + 1);
    window.addEventListener(EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => { window.removeEventListener(EVENT, refresh); window.removeEventListener('storage', refresh); };
  }, []);
  const seen = read(p);
  return id => !seen.includes(id);
}
