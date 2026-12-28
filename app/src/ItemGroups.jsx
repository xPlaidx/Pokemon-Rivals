import React, { useId, useState } from "react";
import { Icon } from "./art";
import { bagScope } from "./bag-preferences.js";
import { ITEM_TYPE_LABELS, itemType } from "../shared/item-types.js";
import "./item-groups.css";

function readClosedGroups(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) return Object.fromEntries(saved.filter(id => typeof id === "string").map(id => [id, true]));
  } catch {}
  return {};
}

// Rows stay keyed siblings even when a Bag item moves to or from Favorites on a long press.
export function useItemGroups(rows, { player, list, byType, special, specialTitle, specialCollapsible = false, search }) {
  const id = useId();
  const key = `rivals.itemGroups.v1:${bagScope(player)}:${list}`;
  const [saved, setSaved] = useState(() => ({ key, closed: readClosedGroups(key) }));
  const closed = saved.key === key ? saved.closed : readClosedGroups(key);
  const [searchChoice, setSearchChoice] = useState({ query: "", closed: {} });
  const query = search.trim();
  const active = query ? (query === searchChoice.query ? searchChoice.closed : {}) : closed;
  const setClosedGroups = (patch) => {
    if (query) {
      setSearchChoice({ query, closed: { ...active, ...patch } });
    } else {
      const next = { ...closed, ...patch };
      setSaved({ key, closed: next });
      try {
        localStorage.setItem(key, JSON.stringify(Object.keys(next).filter(id => next[id])));
      } catch {}
    }
  };
  const groups = new Map();
  for (const row of rows) {
    const key = special(row) ? "special" : byType ? itemType(row.id) : "rest";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const entries = [...groups];
  if (groups.has("special") && entries[0][0] !== "special") {
    entries.splice(entries.findIndex(([key]) => key === "special"), 1);
    entries.unshift(["special", groups.get("special")]);
  }
  const setGroupClosed = (group, value) => setClosedGroups({ [group]: value });
  const collapsibleKeys = [];
  const listed = entries.flatMap(([key, items]) => {
    const title = key === "special" ? specialTitle : key === "rest" ? null : ITEM_TYPE_LABELS[key] ?? ITEM_TYPE_LABELS.other;
    const collapsible = !!title && (key !== "special" || specialCollapsible);
    if (collapsible) collapsibleKeys.push(key);
    const hidden = collapsible && !!active[key];
    const rowId = (row) => `${id}-item-${row.id}`;
    return items.map((row, i) => ({
      row,
      header: i === 0 && title ? {
        title, hidden, collapsible, toggle: () => setGroupClosed(key, !hidden),
        controls: collapsible ? items.map(rowId).join(" ") : undefined,
      } : null,
      rowProps: {
        id: rowId(row),
        hidden,
        "data-item-group": key,
        "data-group-start": i === 0 && !title ? "" : undefined,
        "data-group-end": i === items.length - 1 ? "" : undefined,
      },
    }));
  });
  const revealType = (row) => {
    const type = itemType(row.id);
    if (byType && active[type]) setGroupClosed(type, false);
  };
  const toggleAll = () => {
    if (!collapsibleKeys.length) return;
    const shouldClose = collapsibleKeys.every(key => !active[key]);
    setClosedGroups(Object.fromEntries(collapsibleKeys.map(key => [key, shouldClose])));
  };
  return { listed, revealType, toggleAll };
}

export function ItemGroupHeading({ as: Tag = "div", title, hidden, collapsible, controls, toggle }) {
  return (
    <Tag className="item-group-heading" data-group-start="" data-group-end={hidden ? "" : undefined}>
      {collapsible ? (
        <button type="button" className="item-group-toggle" data-press-style="flat"
          aria-expanded={!hidden} aria-controls={controls} onClick={toggle}>
          {title}
          <Icon name={hidden ? "chevron" : "down"} size={15} />
        </button>
      ) : <h2>{title}</h2>}
    </Tag>
  );
}
