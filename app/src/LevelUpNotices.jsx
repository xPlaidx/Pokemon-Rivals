import React, { useEffect, useRef, useState } from "react";
import { progressSnapshot, levelNotices } from "../shared/level-notices.js";
import { pushNotice } from "./Notifications";
export default function LevelUpNotices({
  player,
  identity,
  blocked,
  suppressPokemonLevels,
}) {
  const previous = useRef(null),
    [queue, setQueue] = useState([]);
  const key = `rivals.level-notices.v1:${identity}`;
  useEffect(() => {
    if (previous.current && previous.current.key !== key) setQueue([]);
    let before =
      previous.current?.key === key ? previous.current.snapshot : null;
    if (!before)
      try {
        before = JSON.parse(localStorage.getItem(key));
      } catch {}
    const after = progressSnapshot(player);
    if (before?.pokemon && Number.isFinite(before.level))
      setQueue((q) => [
        ...q,
        ...levelNotices(before, after).filter(
          (notice) =>
            !suppressPokemonLevels || !notice.species || notice.unlocks.length,
        ),
      ]);
    previous.current = { key, snapshot: after };
    try {
      localStorage.setItem(key, JSON.stringify(after));
    } catch {}
  }, [player, key]);
  useEffect(() => {
    if (blocked || !queue.length) return;
    for (const notice of queue)
      pushNotice("", {
        title: notice.title,
        details: notice.unlocks,
        species: notice.species,
        shiny: notice.shiny,
        category: notice.unlocks.length ? "unlock" : "level",
        action: notice.species ? "go:collection" : undefined,
      });
    setQueue([]);
  }, [queue, blocked]);
  return null;
}
