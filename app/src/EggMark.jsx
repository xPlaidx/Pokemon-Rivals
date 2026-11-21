import React from "react";
export default function EggMark({ label = "Hatched from an egg" }) {
  return (
    <span
      className="egg-provenance"
      role="img"
      aria-label={label}
      title={label}
    >
      🥚
    </span>
  );
}
