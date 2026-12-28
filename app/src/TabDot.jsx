import React from "react";

// The green dot a tab shows when it holds something new that is out of sight (a tab you are not on). The button it sits
// in needs `position: relative` (every `.segmented` button has it, see atlas.css).
export default function TabDot({ show, label = "new" }) {
  if (!show) return null;
  return (
    <>
      <span className="tab-new-dot ready-dot" aria-hidden="true" />
      <span className="sr-only">, {label}</span>
    </>
  );
}
