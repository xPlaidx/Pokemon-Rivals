import React from "react";
import { ITEMS } from "../shared/items.js";
export default function HeldItemMark({ item }) {
  if (!item) return null;
  const label = `Holding ${ITEMS[item]?.name || item}`;
  return (
    <span
      className="held-item-mark"
      role="img"
      aria-label={label}
      title={label}
    >
      <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
        <circle
          cx="10"
          cy="10"
          r="8"
          fill="var(--surface)"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path d="M2 10h16" stroke="currentColor" strokeWidth="2" />
        <path d="M2 10a8 8 0 0 1 16 0Z" fill="currentColor" opacity=".55" />
        <circle
          cx="10"
          cy="10"
          r="3"
          fill="var(--surface)"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
    </span>
  );
}
