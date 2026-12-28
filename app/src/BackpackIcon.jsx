import React from "react";

// Compact navigation artwork based on the red backpack reference.
export default function BackpackIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className="backpack-icon">
      <g stroke="#29282b" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
        <path d="M12 6V4.5C12 3.1 13.2 2 14.5 2h3C18.9 2 20 3.1 20 4.5V6" stroke="#d96a69" />
        <path d="M8 8C4 10 3 17 4 25l4 2M24 8c4 2 5 9 4 17l-4 2" fill="#44464b" />
        <path d="M8 8h16l2 7v12c0 2-2 3-4 3H10c-2 0-4-1-4-3V15z" fill="#b73d47" />
        <path d="M7 18h5v10H7z" fill="#93333e" />
        <path d="M8 7c1-2 3-3 5-3h6c2 0 4 1 5 3l2 7-5 4H11l-5-4z" fill="#e06768" />
        <path d="m6 12 6 4h8l6-4v3l-5 4H11l-5-4z" fill="#e6d4ab" />
        <path d="M13.5 18h5v5h-5z" fill="#45464b" />
        <path d="M16 19v2h1" stroke="#e6d4ab" />
        <rect x="18" y="22" width="6" height="6" rx="1.5" fill="#648cc2" />
      </g>
      <circle cx="17" cy="10" r="2.2" stroke="#f3dfb5" strokeWidth="1.2" />
      <path d="M14.8 10h4.4" stroke="#f3dfb5" strokeWidth="1.2" />
      <circle cx="17" cy="10" r=".7" fill="#f3dfb5" />
    </svg>
  );
}
