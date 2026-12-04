import React, { useId, useState } from "react";
import { Icon } from "./art";
import { ITEM_TYPE_LABELS, itemType } from "../shared/item-types.js";
import "./item-groups.css";

// Rows stay keyed siblings even when a Bag item moves to or from Favorites on a long press.
export function useItemGroups(rows, { byType, special, specialTitle, specialCollapsible = false, search }) {
  const id = useId();
  const [closed, setClosed] = useState({});
  const [searchChoice, setSearchChoice] = useState({ query: "", closed: {} });
  const query = search.trim();
  const active = query ? (query === searchChoice.query ? searchChoice.closed : {}) : closed;
  const setGroupClosed = (key, value) => {
    if (query) {
      setSearchChoice({ query, closed: { ...active, [key]: value } });
    } else {
      setClosed((previous) => ({ ...previous, [key]: value }));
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
  const listed = entries.flatMap(([key, items]) => {
    const title = key === "special" ? specialTitle : key === "rest" ? null : ITEM_TYPE_LABELS[key] ?? ITEM_TYPE_LABELS.other;
    const collapsible = !!title && (key !== "special" || specialCollapsible);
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
  return { listed, revealType };
}

export function ItemGroupHeading({ as: Tag = "div", title, hidden, collapsible, controls, toggle }) {
  return (
    <Tag className="item-group-heading" data-group-start="" data-group-end={hidden ? "" : undefined}>
      {collapsible ? (
        <button type="button" className="item-group-toggle" data-press-style="flat"
          aria-expanded={!hidden} aria-controls={controls} onClick={toggle}>
          {title}
          <Icon name={hidden ? "down" : "up"} size={15} />
        </button>
      ) : <h2>{title}</h2>}
    </Tag>
  );
}
