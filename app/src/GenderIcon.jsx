import React from "react";
import { genderSymbol } from "../shared/pokemon-identity.js";
// Fixed viewBox avoids the different baselines of iOS Unicode gender glyphs.
export default function GenderIcon({ gender }) {
  if (gender !== "M" && gender !== "F") return null;
  const label = gender === "M" ? "Male" : "Female";
  return (
    <svg
      className="gender-symbol gender-icon"
      role="img"
      aria-label={label}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <title>
        {genderSymbol(gender)} {label}
      </title>
      {gender === "M" ? (
        <>
          <circle cx="9" cy="15" r="5.5" />
          <path d="m13 11 8-8m-6 0h6v6" />
        </>
      ) : (
        <>
          <circle cx="12" cy="8" r="5.5" />
          <path d="M12 14v8m-4-4h8" />
        </>
      )}
    </svg>
  );
}
