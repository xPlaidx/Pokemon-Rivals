import React from "react";
import { Icon } from "./art";
import { ITEMS } from "../shared/items.js";
import { heldByNurse } from "../shared/condition.js";
import { martView } from "../shared/mart.js";
import { useItemNewness } from "./item-newness";
import TabDot from "./TabDot";

// Bag and Pokémart tabs. A tab you are not on gets a green dot when it holds items you have not looked at yet
// (the same "New" items the rows themselves are tagged with), so nothing new hides behind the other tab.
export default function ItemsNavigation({ current, onBag, onMart, onRetap, player }) {
  const { isNewItem } = useItemNewness(player);
  const fresh = {
    bag: !!player && Object.keys(ITEMS).some((id) => (player.items?.[id] || 0) > 0 && !heldByNurse(id) && isNewItem(id)),
    mart:
      !!player &&
      martView(player).some((section) =>
        section.items.some((it) => !it.lock && player.itemUnlocks?.[it.id] !== false && isNewItem(it.id)),
      ),
  };
  return (
    <div
      className="segmented my-pokemon-switch items-switch"
      role="tablist"
      aria-label="Items"
    >
      {[
        ["bag", "Bag", onBag],
        ["mart", "Pokémart", onMart],
      ].map(([id, label, select]) => {
        const dot = fresh[id] && current !== id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={current === id}
            className={current === id ? "active" : ""}
            onClick={current === id ? onRetap : select}
          >
            <Icon name={id} size={18} />
            {label}
            <TabDot show={dot} label="new items" />
          </button>
        );
      })}
    </div>
  );
}
