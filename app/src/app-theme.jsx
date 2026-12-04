import React, { useEffect, useState } from "react";
import { Section } from "./settings-ui";
export const APP_ICONS = [
  ["classic", "Classic"],
  ["great-ball", "Great Ball"],
  ["ultra-ball", "Ultra Ball"],
  ["premier-ball", "Premier Ball"],
  ["master-ball", "Master Ball"],
  ["safari-ball", "Safari Ball"],
  ["thunder-stone", "Thunder Stone"],
  ["emerald-gem", "Emerald Gem"],
  ["shiny-star", "Shiny Star"],
  ["twilight-route", "Twilight Route"],
];
export function useAppIcon() {
  const [icon, setIcon] = useState(() => {
    try {
      const saved = localStorage.getItem("rivals.icon");
      return APP_ICONS.some(([id]) => id === saved) ? saved : "classic";
    } catch {
      return "classic";
    }
  });
  useEffect(() => {
    const favicon = document.querySelector('link[rel="icon"]');
    if (favicon)
      favicon.href = `${import.meta.env.BASE_URL}app-icons/${icon}.png`;
  }, [icon]);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("rivals.icon");
      if (saved && !APP_ICONS.some(([id]) => id === saved)) {
        // iOS resets the actual Home Screen icon on activation, even when this preference is missing.
        localStorage.setItem("rivals.icon", "classic");
      }
    } catch {}
  }, []);
  async function change(id) {
    if (!APP_ICONS.some(([value]) => id === value)) return;
    const bridge = window.webkit?.messageHandlers?.rivalsAppIcon;
    if (bridge) await bridge.postMessage(id);
    localStorage.setItem("rivals.icon", id);
    setIcon(id);
  }
  return [icon, change];
}
export function AppIconOptions({ value, onChange, busy }) {
  return (
    <Section title="App icon" className="sx-icons">
      <div className="app-icon-options" role="group" aria-label="App icons">
        {APP_ICONS.map(([id, label]) => (
          <button
            key={id}
            className="app-icon-choice"
            disabled={busy}
            aria-pressed={id === value}
            onClick={() => onChange(id)}
          >
            <img
              src={`${import.meta.env.BASE_URL}app-icons/${id}.png`}
              alt=""
            />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </Section>
  );
}
