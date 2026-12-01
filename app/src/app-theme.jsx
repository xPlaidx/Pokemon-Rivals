import React, { useEffect, useState } from "react";
import { Section } from "./settings-ui";
export const APP_ICONS = [
  ["classic", "Classic"],
  ["rivals-horizon", "Rivals Horizon"],
  ["bulbasaur", "Kanto: Bulbasaur"],
  ["charmander", "Kanto: Charmander"],
  ["squirtle", "Kanto: Squirtle"],
  ["pikachu", "Pikachu"],
  ["emerald-gem", "Emerald Gem"],
  ["shiny-star", "Shiny Star"],
  ["twilight-route", "Twilight Route"],
  ["rival-clash", "Rival Clash"],
];
export function useAppIcon() {
  const [icon, setIcon] = useState(() => {
    try {
      return APP_ICONS.some(
        ([id]) => id === localStorage.getItem("rivals.icon"),
      )
        ? localStorage.getItem("rivals.icon")
        : "classic";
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
      if (localStorage.getItem("rivals.icon") === "rivals-crest")
        change("rivals-horizon").catch(() => {});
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
