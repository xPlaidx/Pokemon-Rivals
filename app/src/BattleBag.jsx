import React, { useId, useState } from "react";
import { BALL_FIELDS, SPECIAL_BALLS, ballCount } from "../shared/balls.js";
import { ballArt } from "../shared/ball-art.js";
import { battleUsable, ITEMS } from "../shared/items.js";
import { compareItemTypes } from "../shared/item-types.js";
import { Icon } from "./art";
import { ItemIcon } from "./item-art";
import { ItemGroupHeading, useItemGroups } from "./ItemGroups";
import "./compact-item-list.css";
import "./battle-bag.css";

const standardBallNotes = {
  basic: "A standard ball for catching wild Pokémon.",
  great: "Catches wild Pokémon more easily than a Poké Ball.",
  ultra: "Catches wild Pokémon more easily than a Great Ball.",
  master: "Catches a wild Pokémon without fail.",
};
const noFavorites = () => false;

function battleBagRows(player, allowCatch, queued) {
  const rows = [];
  if (allowCatch) {
    for (const id of [
      ...Object.keys(BALL_FIELDS),
      ...Object.keys(SPECIAL_BALLS),
    ]) {
      const count = ballCount(player, id);
      if (count > 0)
        rows.push({
          id,
          count,
          name: ballArt(id).name,
          text: SPECIAL_BALLS[id]?.text ?? standardBallNotes[id],
          catch: true,
        });
    }
  }
  for (const [id, item] of Object.entries(ITEMS)) {
    if (!battleUsable(id)) continue;
    const count =
      (player.items?.[id] ?? 0) -
      queued.filter((choice) => choice.startsWith(`item ${id} `)).length;
    if (count > 0) rows.push({ id, count, name: item.name, text: item.text });
  }
  // Keep the same pocket order as the regular Bag, with the standard balls at the top.
  return rows.sort((a, b) => compareItemTypes(a.id, b.id));
}

export default function BattleBag({
  player,
  allowCatch = false,
  queued = [],
  disabled,
  onCatch,
  onItem,
}) {
  const baseId = useId();
  const [expanded, setExpanded] = useState(null);
  const rows = battleBagRows(player, allowCatch, queued);
  const { listed } = useItemGroups(rows, {
    player,
    list: "battle-bag",
    byType: true,
    special: noFavorites,
    search: "",
  });
  return (
    <section className="battle-bag" aria-label="Battle Bag">
      {listed.length ? (
        <div className="compact-item-list item-group-list">
          {listed.map(({ row, header, rowProps }) => {
            const opened = !rowProps.hidden && expanded === row.id;
            const id = `${baseId}-${row.id}`;
            return (
              <React.Fragment key={row.id}>
                {header && <ItemGroupHeading {...header} />}
                <div
                  className="compact-item-entry"
                  {...rowProps}
                  data-item-id={row.id}
                  data-expanded={opened}
                >
                  <button
                    type="button"
                    className="compact-item-summary"
                    data-press-style="content"
                    aria-expanded={opened}
                    aria-controls={opened ? id : undefined}
                    onClick={() => setExpanded(opened ? null : row.id)}
                  >
                    <span className="compact-item-face" data-press-content>
                      <span className="compact-item-icon">
                        <ItemIcon id={row.id} size={26} />
                      </span>
                      <span className="compact-item-name">
                        <strong>{row.name}</strong>
                      </span>
                      <span className="compact-item-meta">
                        ×{row.count.toLocaleString()}
                        <Icon name={opened ? "down" : "chevron"} size={14} />
                      </span>
                    </span>
                  </button>
                  {opened && (
                    <div
                      id={id}
                      className="compact-item-detail battle-bag-detail"
                    >
                      <p>{row.text}</p>
                      <button
                        type="button"
                        className="btn primary"
                        disabled={disabled}
                        onClick={() =>
                          row.catch ? onCatch(row.id) : onItem(row.id)
                        }
                      >
                        {row.catch ? "Throw" : "Use"} {row.name}
                      </button>
                    </div>
                  )}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      ) : (
        <p className="muted" role="status">
          You have no items you can use in battle.
        </p>
      )}
    </section>
  );
}
