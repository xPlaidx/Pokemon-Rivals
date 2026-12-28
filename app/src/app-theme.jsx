import React, { useEffect, useRef, useState } from "react";
import { Section } from "./settings-ui";
import { classicIconPreset } from "./classic-icon.js";
export const APP_ICONS = [
  ["rivals", "Rivals"],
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
const MATCH_KEY = "rivals.classicIconMatchesTheme";
const validIcon = (id) => APP_ICONS.some(([value]) => id === value);
const appIconBridge = () => window.webkit?.messageHandlers?.rivalsAppIcon;

export function useAppIcon(palette, background, onError) {
  const [icon, setIcon] = useState(() => {
    try {
      const saved = localStorage.getItem("rivals.icon");
      return validIcon(saved) ? saved : "classic";
    } catch {
      return "classic";
    }
  });
  const [matchTheme, setMatchTheme] = useState(() => {
    try {
      return localStorage.getItem(MATCH_KEY) === "on";
    } catch {
      return false;
    }
  });
  const [changing, setChanging] = useState(false);
  const preset = classicIconPreset(palette, background);
  const current = useRef({ icon, matchTheme });
  const lastPreset = useRef(preset);
  const jobs = useRef(Promise.resolve());
  const error = useRef(onError);
  error.current = onError;
  // iOS handles one icon change at a time. Re-read preferences when a queued request runs.
  const enqueue = (task) => {
    const next = jobs.current.then(task);
    jobs.current = next.catch(() => {});
    return next;
  };
  const toNative = (id, match) =>
    appIconBridge()?.postMessage(
      id === "classic" && match ? "classic:" + lastPreset.current : id,
    );

  useEffect(() => {
    const favicon = document.querySelector('link[rel="icon"]');
    const file = icon === "classic" ? "classic-" + preset : icon;
    if (favicon)
      favicon.href = `${import.meta.env.BASE_URL}app-icons/${file}.png`;
  }, [icon, preset]);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("rivals.icon");
      if (saved && !validIcon(saved))
        localStorage.setItem("rivals.icon", "classic");
    } catch {}
  }, []);
  useEffect(() => {
    // Only explicit theme changes request a new iOS icon, never a launch or Light/Dark toggle.
    if (lastPreset.current === preset) return;
    lastPreset.current = preset;
    enqueue(() => {
      if (current.current.icon === "classic" && current.current.matchTheme)
        return toNative("classic", true);
    }).catch(() =>
      error.current?.(
        "Rivals changed theme, but iOS couldn’t change the Home Screen icon.",
      ),
    );
  }, [preset]);

  async function change(id) {
    if (!validIcon(id)) return;
    setChanging(true);
    try {
      await enqueue(async () => {
        await toNative(id, current.current.matchTheme);
        localStorage.setItem("rivals.icon", id);
        current.current.icon = id;
        setIcon(id);
      });
    } finally {
      setChanging(false);
    }
  }
  async function changeMatch(match) {
    setChanging(true);
    try {
      await enqueue(async () => {
        if (current.current.icon !== "classic" || !appIconBridge()) return;
        await toNative("classic", match);
        localStorage.setItem(MATCH_KEY, match ? "on" : "off");
        current.current.matchTheme = match;
        setMatchTheme(match);
      });
    } finally {
      setChanging(false);
    }
  }
  return {
    icon,
    change,
    matchTheme,
    changeMatch,
    changing,
    canMatch: !!appIconBridge(),
  };
}
export function AppIconOptions({
  value,
  onChange,
  busy,
  matchTheme,
  onMatchChange,
  canMatch,
}) {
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
              className={id === "classic" ? "classic-icon-preview" : undefined}
              src={`${import.meta.env.BASE_URL}app-icons/${id === "classic" ? "classic-mark" : id}.png`}
              alt=""
            />
            <span>{label}</span>
          </button>
        ))}
      </div>
      {canMatch && value === "classic" && (
        <label className="audio-toggle-row sx-row sx-toggle">
          <span className="sx-text">
            <strong>Match app theme</strong>
            <small>
              Color the Classic Home Screen icon. iOS may show a confirmation.
            </small>
          </span>
          <input
            type="checkbox"
            role="switch"
            aria-label="Match app theme"
            checked={matchTheme}
            disabled={busy}
            onChange={(e) => onMatchChange(e.target.checked)}
          />
          <span className="switch-track" aria-hidden="true">
            <span />
          </span>
        </label>
      )}
    </Section>
  );
}
