import { useEffect, useState } from "react";
const EVENT = "rivals:item-seen";
const keyFor = p => `rivals.itemsSeen.v1:${p?.guest ? 'guest' : 'account'}:${p?.trainerId || p?.name || 'trainer'}`;
const read = key => {
  try { const value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value : []; }
  catch { return []; }
};
const markSeen = (key, ids) => {
  const seen = read(key), next = [...new Set([...seen, ...ids])];
  if (next.length === seen.length) return;
  try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
  window.dispatchEvent(new Event(EVENT));
};
export function markItemSeen(p, id) {
  if (p && id) markSeen(keyFor(p), [id]);
}
export function useItemNewness(p) {
  const [, update] = useState(0);
  const [root, itemsRef] = useState(null);
  const key = keyFor(p);
  useEffect(() => {
    const refresh = () => update(n => n + 1);
    window.addEventListener(EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => { window.removeEventListener(EVENT, refresh); window.removeEventListener('storage', refresh); };
  }, []);
  useEffect(() => {
    if (!root || typeof IntersectionObserver === "undefined") return;
    const observed = new Set(), viewed = new Set();
    const acknowledge = nodes => markSeen(key, nodes.filter(node => viewed.has(node)).map(node => node.dataset.itemId).filter(Boolean));
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5 && document.visibilityState !== "hidden") viewed.add(entry.target);
        // Keep New while the row is being read; dismiss it only after it leaves.
        else if (!entry.isIntersecting) acknowledge([entry.target]);
      }
    }, { threshold: [0, 0.5] });
    const sync = () => {
      for (const node of observed) if (!root.contains(node)) {
        acknowledge([node]); observer.unobserve(node); observed.delete(node); viewed.delete(node);
      }
      for (const node of root.querySelectorAll('.inventory-item[data-item-id]')) if (!observed.has(node)) { observed.add(node); observer.observe(node); }
    };
    sync();
    const changes = new MutationObserver(sync);
    changes.observe(root, { childList: true, subtree: true });
    return () => { changes.disconnect(); observer.disconnect(); acknowledge([...observed]); };
  }, [root, key]);
  const seen = read(key);
  return { isNewItem: id => !seen.includes(id), itemsRef };
}
