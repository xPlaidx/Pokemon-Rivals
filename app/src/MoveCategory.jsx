import React from "react";
// Physical, Special or Status as the mainline icons: an orange burst, a blue swirl and a grey circle with a bar.
// (Gen III splits Physical and Special by the move's type.)
export default function MoveCategory({ category, size = 20 }) {
  if (!category) return null;
  const kind = category.toLowerCase();
  return (
    <span className="move-cat" data-cat={kind} role="img" aria-label={category} title={category}>
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        {kind === "physical" ? (
          <>
            <path d="M12 1.8l2.3 4.6 4.7-2.2-1 5.1 5.2.4-3.6 3.7 3.2 4-5.1.2.7 5.1-4.4-2.7-4.4 2.7.7-5.1-5.1-.2 3.2-4L1 9.7l5.2-.4-1-5.1 4.7 2.2z" fill="#f08030" stroke="#8a3b0c" strokeWidth="1.2" strokeLinejoin="round" />
            <circle cx="12" cy="12" r="3.4" fill="#ffd9a8" />
          </>
        ) : kind === "special" ? (
          <>
            <circle cx="12" cy="12" r="10" fill="#5f8fe8" stroke="#1f3f86" strokeWidth="1.2" />
            <path d="M12 4.6a7.4 7.4 0 1 0 7.4 7.4 5.2 5.2 0 0 0-5.2-5.2 3.4 3.4 0 0 0-3.4 3.4 2 2 0 0 0 2 2" fill="none" stroke="#e6efff" strokeWidth="1.7" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="10" fill="#9aa0ad" stroke="#4b5060" strokeWidth="1.2" />
            <rect x="6.2" y="10.6" width="11.6" height="2.8" rx="1.4" fill="#f1f3f7" />
          </>
        )}
      </svg>
    </span>
  );
}

// Power, accuracy and PP as three labelled values.
export function MoveStats({ move }) {
  const acc = move.accuracy === true || move.accuracy == null ? "—" : `${move.accuracy}%`;
  return (
    <span className="move-stats">
      <span><em>Pwr</em>{move.power || "—"}</span>
      <span><em>Acc</em>{acc}</span>
      <span><em>PP</em>{move.currentPP != null ? `${move.currentPP}/${move.maxPP ?? move.pp}` : move.pp}</span>
    </span>
  );
}

export function MoveCategoryNote({ move }) {
  return move.category !== "Status" ? <p className="muted move-info-note">Each move has its own category: {move.name} is {move.category.toLowerCase()}, so it uses {move.category === "Physical" ? "Attack and Defense" : "Sp. Atk and Sp. Def"}.</p> : null;
}
