import React from "react";
import "./rarity-pill.css";

// Display only a tier already assigned by the feature (eggs, Safari, orders).
// Do not infer a tier from an item name, species or price.
const LABELS = Object.freeze({
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  legendary: "Legendary",
  special: "Special",
});

export default function RarityPill({ tier, suffix = "", className = "" }) {
  if (!Object.hasOwn(LABELS, tier)) return null;
  return (
    <span className={`rarity-pill ${className}`.trim()} data-rarity={tier}>
      {LABELS[tier]}{suffix}
    </span>
  );
}
