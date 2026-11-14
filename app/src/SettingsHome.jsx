import React from "react";
import { Icon, Sprite, TrainerPortrait } from "./art";
import { SettingSwitch } from "./game-preferences";
import { BADGES } from "../shared/trainer-progress.js";
import { STATUS_TEXT } from "./server-connection";

const GROUPS = [
  {
    title: "Game",
    rows: [
      ["battle-settings", "Battle Settings", "Battle speed, text, haptics, border", "battle", "#e4684f"],
      ["notification-settings", "Notifications", "Alerts for expeditions and quests", "bell", "#e9a23b"],
      ["online", "Online", "Server address and connection", "chat", "#4aa8e0"],
    ],
  },
  {
    title: "Look and feel",
    rows: [["app-theme", "Appearance", "Theme, tint, app icon", "palette", "#9b7bea"]],
  },
  {
    title: "Your data",
    rows: [["backup", "Backup", "Keep your save safe", "backup", "#4a9be0"]],
  },
  {
    title: "Help",
    rows: [
      ["whats-new", "What's New", "Notes for the latest updates", "spark", "#34c759"],
      ["welcome", "Welcome tour", "Replay the intro and set up", "explore", "#34b8a8"],
      ["feedback", "Feedback", "Send a message or screenshots", "chat", "#e06c9f"],
    ],
  },
];

const TEST_GROUP = {
  title: "Testing",
  rows: [["test-tools", "Test tools", "Skip time, hatch eggs, faint, more", "spark", "#e0a43b"]],
};
// Settings home: a profile header, quick switches, then grouped rows.
export default function SettingsHome({
  p,
  level,
  guest,
  quick,
  whatsNewUnseen,
  online,
  onOpen,
  onTrainerCard,
  onLogout,
  onReset,
  onDelete,
  version,
  canCheckUpdates,
  checkingUpdate,
  onCheckUpdates,
}) {
  const kind = p.simulated ? "Simulated" : guest ? "Guest" : "Account";
  return (
    <div className="settings-home">
      <button className="panel settings-profile" onClick={onTrainerCard}>
        <span className="settings-profile-avatar">
          <TrainerPortrait />
        </span>
        <span className="settings-profile-text">
          <strong>{p.name}</strong>
          <small>
            Trainer Lv. {p.simulated ? "∞" : level} · {(p.badges || []).length}/{BADGES.length} badges
          </small>
          <em className="settings-chip">{kind}</em>
        </span>
        <Icon name="chevron" />
      </button>

      <section className="panel settings-quick" aria-label="Quick settings">
        {quick.map(([label, icon, value, set]) => (
          <div className="settings-quick-row" key={label}>
            {icon.startsWith("sprite:") ? (
              <span className="settings-tile settings-tile-sprite" style={{ "--tile": "#58c878" }}>
                <Sprite species={icon.slice(7)} size={38} />
              </span>
            ) : (
              <span className="settings-tile" style={{ "--tile": "#58c878" }}>
                <Icon name={icon} size={18} />
              </span>
            )}
            <strong aria-hidden="true">{label}</strong>
            <SettingSwitch hideLabel label={label} checked={!!value} onChange={set} />
          </div>
        ))}
      </section>

      {[...GROUPS, ...(p.simulated ? [TEST_GROUP] : [])].map((g) => (g.title === "Help" && canCheckUpdates ? { ...g, rows: [...g.rows, ["check-updates", checkingUpdate ? "Checking…" : "Check for Updates", "See if a newer build is available", "backup", "#5ac8fa"]] } : g)).map((g) => (
        <section key={g.title} className="settings-group">
          <h2 className="settings-group-title">{g.title}</h2>
          <div className="panel settings-list">
            {g.rows.map(([id, title, sub, icon, tile]) => (
              <button key={id} className="settings-item" onClick={() => (id === "check-updates" ? onCheckUpdates?.() : onOpen(id))} disabled={id === "check-updates" && checkingUpdate}>
                <span className="settings-tile" style={{ "--tile": tile }}>
                  <Icon name={icon} size={20} />
                </span>
                <span className="settings-item-text">
                  <strong>{title}</strong>
                  <small>{sub}</small>
                </span>
                {id === "online" && online && (
                  <span className="online-chip" data-status={online.status}>
                    {STATUS_TEXT[online.status]}
                  </span>
                )}
                {id === "whats-new" && whatsNewUnseen && (
                  <span className="card-new-dot" role="status" aria-label="New" />
                )}
                <Icon name="chevron" size={18} />
              </button>
            ))}
          </div>
        </section>
      ))}

      <div className="settings-account-actions">
        <button className="settings-logout" onClick={onLogout}>
          <Icon name="exit" size={20} /> Log out
        </button>
        {!p.simulated && !guest && onDelete && (
          <button className="btn danger" onClick={onDelete}>
            Delete account
          </button>
        )}
        {(p.simulated || guest) && (
          <button className="btn danger" onClick={onReset}>
            {p.simulated ? "Reset simulated account" : "Reset guest account"}
          </button>
        )}
      </div>
      <p className="app-version">Pokémon Rivals · {version}</p>
    </div>
  );
}
