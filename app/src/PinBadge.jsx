import React from "react";
import { Icon } from "./art";

// An enamel pin: a round colored rim with the achievement's icon in the middle. `locked` greys it out.
export default function PinBadge({ pin, size = 44, locked = false }) {
  return (
    <span className={`pin-badge tone-${pin.tone}${locked ? " locked" : ""}`} style={{ width: size, height: size }} role="img" aria-label={`${pin.name}${locked ? " (not earned yet)" : ""}`} title={pin.name}>
      <Icon name={pin.icon} size={Math.round(size * 0.5)} />
    </span>
  );
}
