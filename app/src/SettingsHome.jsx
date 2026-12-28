import IdleDefaultsSettings from "./IdleDefaultsSettings";
import { idleDefaultsKey } from "./idle-defaults";
import { rotomNative } from "./personal-chatgpt.js";
import React, { useState } from "react";
import { readAIProvider, saveAIProvider } from "./ai-build.js";
import { Icon, TrainerPortrait } from "./art";
import { Section, SelectRow, ActionRow, ToggleRow } from "./settings-ui";
import { setCollectionPreference, useCollectionPreferences } from "./CollectionFilters";
import { WELCOME_MODES } from "./welcome-back";
import { BADGES } from "../shared/trainer-progress.js";
import { STATUS_TEXT } from "./server-connection";
import { stepsAvailable } from "./steps";
import { requiresNewMenus, setMenuPreview, useMenuPreview } from "./menu-preview.jsx";

const GROUPS = [
  {
    title: "Game",
    rows: [
      ["battle-settings", "Battle Settings", "Speed, controls, border", "battle", "#e4684f"],
      ["notification-settings", "Notifications", "Push and in-game alerts", "bell", "#e9a23b"],
      ["steps-settings", "Walk to hatch", "Steps speed up eggs", "explore", "#34b8a8"],
    ],
  },
  {
    title: "Display & sound",
    rows: [
      ["app-theme", "Appearance", "Theme, art, app icon", "palette", "#9b7bea"],
      ["sound-settings", "Sound", "Volume and mute", "sound", "#58c878"],
    ],
  },
  {
    title: "Data & online",
    rows: [
      ["backup", "Backup", "Save and restore", "backup", "#4a9be0"],
      ["online", "Online", "Server status", "chat", "#4aa8e0"],
    ],
  },
  {
    title: "Help",
    rows: [
      ["guides", "Tips & guides", "Tips, egg rules, mechanics", "journal", "#7a8cf0"],
      ["whats-new", "What's New", "Latest updates", "spark", "#34c759"],
      ["welcome", "Welcome tour", "Replay the intro", "explore", "#34b8a8"],
      ["feedback", "Feedback", "Send a message", "chat", "#e06c9f"],
    ],
  },
];

const TEST_GROUP = {
  title: "Testing",
  rows: [["test-tools", "Test tools", "Skip time, hatch eggs, more", "spark", "#e0a43b"]],
};
// Settings home: a profile header, quick switches, then grouped rows.
export default function SettingsHome({
  p,
  layoutPreferences,
  onLayoutPreferences,
  level,
  guest,
  whatsNewUnseen,
  online,
  onOpen,
  onTrainerCard,
  onLogout,
  onReset,
  onDelete,
  version,
  updateChannel = "main",
  onUpdateChannel,
  onEnableBeta,
  canCheckUpdates,
  checkingUpdate,
  onCheckUpdates,
  onCollectionPreferenceError,
  onPokemonTabPreferenceChange,
  welcomeMode,
  onWelcomeMode,
}) {
  const menuPreview = useMenuPreview(updateChannel);
  const collection = useCollectionPreferences();
  const collectionToggle = (name) => (on) => {
    if (!setCollectionPreference(name, on)) onCollectionPreferenceError?.();
    else if (name === "rememberTab") onPokemonTabPreferenceChange?.(on);
  };
  const [provider, setProvider] = useState(readAIProvider);
  const [wantBeta, setWantBeta] = useState(false);
  const [code, setCode] = useState("");
  const [accessError, setAccessError] = useState("");
  const [authorizing, setAuthorizing] = useState(false);
  const kind = p.simulated ? "Simulated" : guest ? "Local" : "Account";
  const renderGroup = (g) => (
          <section className="settings-group" key={g.title}>
            <h2 className="settings-group-title">{g.title}</h2>
            <div className="panel settings-list">
              {g.rows.filter(([id]) => id !== "steps-settings" || stepsAvailable()).map(([id, title, sub, icon, tile]) => (
                <button key={id} className="settings-item" onClick={() => onOpen(id)}>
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
  );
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

      {renderGroup(GROUPS[0])}
      {renderGroup(GROUPS[1])}
      <Section title="Layout">
        <ToggleRow label="Compact interface" hint="Tighter lists and cards. Battle layouts stay the same." checked={layoutPreferences?.compactInterface} onChange={(on) => onLayoutPreferences?.({ compactInterface: on })} />
        <ToggleRow label="Hide extra descriptions" hint="Hide optional tips and subtitles. Requirements and warnings stay visible." checked={layoutPreferences?.hideExtraDescriptions} onChange={(on) => onLayoutPreferences?.({ hideExtraDescriptions: on })} />
      </Section>

      <Section title="Home & collection">
        <SelectRow label="Welcome Back" hint="Choose how new ready actions appear on Home." value={welcomeMode} onChange={(event) => onWelcomeMode?.(event.target.value)}>
          {WELCOME_MODES.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
        </SelectRow>
        <ToggleRow label="Remember Pokémon tab" hint="Return to your last section and scroll position, including Pokédex filters." checked={collection.rememberTab} onChange={collectionToggle("rememberTab")} />
        <ToggleRow label="Remember Collection filters" hint="Restore your search, sort and filters when you return." checked={collection.remember} onChange={collectionToggle("remember")} />
        <ToggleRow label="Protect favorites from release" hint="Unstar a favorite before releasing it." checked={collection.protect} onChange={collectionToggle("protect")} />
      </Section>

      <IdleDefaultsSettings key={idleDefaultsKey(p)} p={p} />

      {renderGroup(GROUPS[2])}

      {updateChannel === "beta" && (
        <Section title="Rotom AI" hint={rotomNative() ? "Choose ChatGPT or Apple Intelligence from Rotom setup or Chat options." : "Gemini works in Rivals when enabled on the server. ChatGPT and Claude use copy and paste."}>
          <SelectRow label="AI provider" value={provider} onChange={(event) => {
            setProvider(event.target.value); saveAIProvider(event.target.value);
          }}>
            <option value="chatgpt">ChatGPT</option>
            <option value="claude">Claude</option>
            <option value="gemini">Gemini (in Rivals)</option>
          </SelectRow>
        </Section>
      )}
      <Section title="App updates" hint={updateChannel === "beta" ? "Tester access on. Beta builds may be unfinished." : "Beta is for invited testers with an access code."}>
        <SelectRow disabled={authorizing} label="Update branch" value={wantBeta ? "beta" : updateChannel} onChange={(e) => {
          setAccessError("");
          setCode("");
          if (e.target.value === "beta" && updateChannel !== "beta") setWantBeta(true);
          else { setWantBeta(false); onUpdateChannel?.(e.target.value); }
        }}>
          <option value="main">Main</option>
          <option value="beta">Beta</option>
        </SelectRow>
        {wantBeta && updateChannel !== "beta" && (
          <form className="beta-access-form sx-row sx-stack" onSubmit={async (e) => {
            e.preventDefault();
            setAuthorizing(true); setAccessError("");
            try { await onEnableBeta(code); setCode(""); setWantBeta(false); }
            catch (error) { setAccessError(error.message); }
            finally { setAuthorizing(false); }
          }}>
            <label>Beta access code<input type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} value={code} disabled={authorizing} onChange={(e) => setCode(e.target.value)} /></label>
            <button type="submit" className="btn secondary" disabled={authorizing || !code.trim()}>{authorizing ? "Verifying…" : "Enable Beta"}</button>
            {accessError && <p role="alert">{accessError}</p>}
          </form>
        )}
        {canCheckUpdates && <ActionRow label={checkingUpdate ? "Checking…" : "Check for Updates"} hint="Look for a newer build" onClick={() => onCheckUpdates?.()} disabled={checkingUpdate} />}
      </Section>
      {!requiresNewMenus(updateChannel) && (
        <Section title="Beta previews" hint="Turn this off to restore the original menus. Your save is unchanged.">
          <ToggleRow label="New menus" hint="Move learner, Bag, and Poké Mart" checked={menuPreview} onChange={setMenuPreview} />
        </Section>
      )}
      {renderGroup(GROUPS[3])}
      {p.simulated && renderGroup(TEST_GROUP)}
      <section className="settings-group settings-account">
        <h2 className="settings-group-title">Account</h2>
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
            {p.simulated ? "Reset simulated account" : "Reset local account"}
          </button>
        )}
        </div>
      </section>
      <p className="app-version">Pokémon Rivals · {version}</p>
    </div>
  );
}
