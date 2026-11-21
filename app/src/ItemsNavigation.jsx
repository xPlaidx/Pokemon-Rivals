import React from "react";
import { Icon } from "./art";

export default function ItemsNavigation({ current, onBag, onMart }) {
  return (
    <div
      className="segmented my-pokemon-switch items-switch"
      role="tablist"
      aria-label="Items"
    >
      {[
        ["bag", "Bag", onBag],
        ["mart", "Pokémart", onMart],
      ].map(([id, label, select]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={current === id}
          className={current === id ? "active" : ""}
          onClick={select}
        >
          <Icon name={id} size={18} />
          {label}
        </button>
      ))}
    </div>
  );
}
