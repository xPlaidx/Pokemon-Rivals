import React from "react";
import { natureMark, natureEffect } from "../shared/natures.js";

// Like the games: a stat the Nature raises (+10%) is red, one it lowers (-10%) is blue.
export const natureClass = (nature, stat) => {
  const m = natureMark(nature, stat);
  return m ? `nature-${m}` : "";
};
// A small arrow next to the stat name, with matching text for screen readers.
export function NatureArrow({ nature, stat }) {
  const m = natureMark(nature, stat);
  if (!m) return null;
  return (
    <>
      <span className="nature-arrow" aria-hidden="true">{m === "up" ? "▲" : "▼"}</span>
      <span className="sr-only">{m === "up" ? ", raised 10% by its Nature" : ", lowered 10% by its Nature"}</span>
    </>
  );
}
// "Adamant: Attack up, Sp. Attack down" under a stat table (nothing for a neutral Nature).
export function NatureLegend({ nature, labels }) {
  const { plus, minus } = natureEffect(nature);
  if (!plus) return <p className="nature-legend muted">{nature || "Serious"} is a neutral Nature: no stat is raised or lowered.</p>;
  return (
    <p className="nature-legend">
      <strong>{nature}</strong>: <span className="nature-up">{labels[plus]} +10% ▲</span>, <span className="nature-down">{labels[minus]} −10% ▼</span>
    </p>
  );
}
