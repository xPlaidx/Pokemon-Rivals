import { useState } from "react";
import { storageSlots, BOX_SIZE } from "../shared/storage.js";
const key = (p) =>
  `rivals.collectionBox.v1:${p?.simulated ? "simulated" : p?.guest ? "guest" : "account"}:${p?.trainerId || p?.name || "trainer"}`;
export function readCollectionBox(p, storage = globalThis.localStorage) {
  let value;
  try {
    value = JSON.parse(storage?.getItem(key(p)));
  } catch {}
  return Number.isSafeInteger(value) && value >= 0
    ? Math.min(value, Math.ceil(storageSlots(p).length / BOX_SIZE) - 1)
    : 0;
}
export function writeCollectionBox(
  p,
  value,
  storage = globalThis.localStorage,
) {
  if (!Number.isSafeInteger(value) || value < 0) return;
  try {
    storage?.setItem(key(p), JSON.stringify(value));
  } catch {}
}
export function useCollectionBox(p) {
  const identity = key(p);
  const [saved, setSaved] = useState(() => ({
    identity,
    box: readCollectionBox(p),
  }));
  if (saved.identity !== identity)
    setSaved({ identity, box: readCollectionBox(p) });
  const box = saved.identity === identity ? saved.box : readCollectionBox(p);
  return [
    Math.min(box, Math.ceil(storageSlots(p).length / BOX_SIZE) - 1),
    (value) => {
      const next = typeof value === "function" ? value(box) : value;
      writeCollectionBox(p, next);
      setSaved({ identity, box: next });
    },
  ];
}
