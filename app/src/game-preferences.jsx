import React, { useEffect, useState } from "react";
import { AppSelect, ColorSelect } from "./ui";
import { FRIEND_BATTLE_PACING } from "./battle-playback-preferences.js";
import { TEXT_SPEEDS } from "../shared/battle-pacing.js";
import { NOTIFY_DEFAULTS } from "../shared/app-notifications.js";
import { Section, Row, ToggleRow, SelectRow, ActionRow } from "./settings-ui";
import { AUDIO_CHANNELS, mixedVolume, normalizeVolume } from "./audio-mix.js";
const DEFAULTS = {
  ...NOTIFY_DEFAULTS,
  textSpeed: "normal",
  // How fast battle animations and pauses play: 1, 1.5, 2 or 3 times.
  battleSpeed: 1,
  appNotices: false,
  appFriends: true, // push: friend requests and battle requests while the app is closed
  appGifts: false, // opt in to notifications for server-delivered gifts
  appUpdates: true, // push: a new version of Pokemon Rivals is available
  inGameNotices: true,
  battleShortcut: "",
  catchShortcut: "basic",
  noticeDuration: 4000,
  generalNotices: true,
  levelNotices: true,
  friendNotices: true, // a friend request or battle request arrived (shown while the app is open)
  skipIdlePlan: false,
  // One combined card after a battle; off brings back the older two-step result.
  singleResultCard: true,
  // Sound: start every session muted, and cap how loud the game can get (percent of the phone's volume).
  muteByDefault: false,
  maxVolume: 100,
  ...Object.fromEntries(AUDIO_CHANNELS.map(([key]) => [key, 100])),
  lowHpMusic: false,
  routeAmbience: false,
  battleBorder: "cartridge",
  battleBorderColor: "#3a7a5a",
  // Pokémon art outside battle: "gen3" (Gen 1-3) or "gen4". Battles follow the region.
  spriteStyle: "gen3",
  visualStyle: "region",
  compactInterface: false,
  hideExtraDescriptions: false,
};
export const audioVolume = (type, base = 1) => mixedVolume(gamePreferences(), type, base);
export const BATTLE_SPEEDS = [0.5, 1, 1.5, 2, 3];
// Friend battles use normal text and 1.25× battle speed. main.jsx applies the override while the battle is on screen;
// saved settings stay untouched and apply again outside friend battles.
let pacingForced = false;
export function setForcedPacing(on) {
  on = !!on;
  pacingForced = on;
}
export const isPacingForced = () => pacingForced;
// Show the match pace only when it differs from a player's saved settings.
export const pacingOverridden = () => {
  const p = savedPreferences();
  return pacingForced && (p.textSpeed !== FRIEND_BATTLE_PACING.textSpeed || p.battleSpeed !== FRIEND_BATTLE_PACING.battleSpeed);
};
export { FRIEND_BATTLE_PACING };
export function gamePreferences() {
  const p = savedPreferences();
  return pacingForced ? { ...p, ...FRIEND_BATTLE_PACING } : p;
}
// The saved settings as the player left them (no battle override). Saving a setting always starts from these.
function savedPreferences() {
  try {
    const p =
      JSON.parse(localStorage.getItem("rivals.game-preferences.v1")) || {};
    // The old "don't show again" flag lived in its own key.
    if (p.skipIdlePlan === undefined && localStorage.getItem("rivals.idle-skip-plan.v1") === "1")
      p.skipIdlePlan = true;
    return {
      ...DEFAULTS,
      ...p,
      visualStyle: p.visualStyle ?? (p.battleSpriteStyle === "gen3" || p.battleSpriteStyle === "gen4" ? p.battleSpriteStyle : p.spriteStyle === "gen4" ? "gen4" : "region"),
      maxVolume: normalizeVolume(p.maxVolume),
      ...Object.fromEntries(AUDIO_CHANNELS.map(([key]) => [key, normalizeVolume(p[key])])),
      compactInterface: p.compactInterface === true,
      hideExtraDescriptions: p.hideExtraDescriptions === true,
      lowHpMusic: p.lowHpMusic === true,
      routeAmbience: p.routeAmbience === true,
      textSpeed: TEXT_SPEEDS.includes(p.textSpeed)
        ? p.textSpeed
        : "normal",
      battleSpeed: BATTLE_SPEEDS.includes(Number(p.battleSpeed))
        ? Number(p.battleSpeed)
        : 1,
      // Saved values from the old 4.5/7.5/11 second options carry over.
      noticeDuration: [2000, 4000, 6000].includes(p.noticeDuration)
        ? p.noticeDuration
        : ({ 4500: 2000, 7500: 4000, 11000: 6000 })[p.noticeDuration] || 4000,
    };
  } catch {
    return { ...DEFAULTS };
  }
}
export function useGamePreferences() {
  const [prefs, set] = useState(gamePreferences);
  useEffect(() => {
    const update = () => set(gamePreferences());
    window.addEventListener("rivals:preferences", update);
    return () => window.removeEventListener("rivals:preferences", update);
  }, []);
  return [
    prefs,
    (patch) => {
      const next = { ...savedPreferences(), ...patch };
      try {
        localStorage.setItem(
          "rivals.game-preferences.v1",
          JSON.stringify(next),
        );
      } catch {}
      set(next);
      window.dispatchEvent(new Event("rivals:preferences"));
    },
  ];
}
export function SettingSwitch({ label, checked, onChange, hideLabel = false }) {
  return (
    <label className="audio-toggle-row">
      <strong className={hideLabel ? "sr-only" : undefined}>{label}</strong>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="switch-track" aria-hidden="true">
        <span />
      </span>
    </label>
  );
}

export function NotificationSettings({ onTestPush = null }) {
  const [p, set] = useGamePreferences();
  const [permissionNote, setPermissionNote] = useState("");
  const [testNote, setTestNote] = useState("");
  async function setAppNotices(enabled) {
    setPermissionNote("");
    try {
      const native = window.webkit?.messageHandlers?.rivalsNotifications;
      if (native && !(await native.postMessage(enabled))) {
        set({ appNotices: false });
        setPermissionNote("Allow notifications for Pokemon Rivals in iOS Settings.");
        return;
      }
      set({ appNotices: enabled });
    } catch {
      setPermissionNote("Couldn’t change app notifications.");
    }
  }
  const hours = Array.from({ length: 24 }, (_, h) => (
    <option key={h} value={h}>
      {new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: "numeric" })}
    </option>
  ));
  return (
    <>
      <Section title="Push alerts" hint="Sent by your phone, even when the app is closed.">
        <ToggleRow label="App Notifications" checked={p.appNotices} onChange={setAppNotices} />
        {permissionNote && <small className="sx-note" role="status">{permissionNote}</small>}
        {p.appNotices && <ToggleRow label="New app versions" checked={p.appUpdates !== false} onChange={(appUpdates) => set({ appUpdates })} />}
        {p.appNotices && typeof onTestPush === "function" && <ToggleRow label="Gifts" checked={p.appGifts === true} onChange={(appGifts) => set({ appGifts })} />}
        {p.appNotices && onTestPush && (
          <>
            <ActionRow
              label="Send a test notification"
              chevron={false}
              onClick={async () => {
                setTestNote("Sending…");
                setTestNote(await onTestPush());
              }}
            />
            {testNote && <small className="sx-note" role="status">{testNote}</small>}
          </>
        )}
      </Section>
      {p.appNotices && (
        <Section title="Notify me when">
          {[
            ["appIdle", "An idle expedition finishes"],
            ["appEggs", "An egg is ready to hatch"],
            ["appDaycare", "The Day Care has an egg"],
            ["appQuests", "New goals are ready"],
            ["appTickets", "Expedition tickets are full"],
            ["appRematch", "A trainer wants a rematch"],
            ["appComeback", "I've been away 3 days"],
          ].map(([id, label]) => (
            <ToggleRow key={id} label={label} checked={p[id]} onChange={(checked) => set({ [id]: checked })} />
          ))}
          <ToggleRow label="Quiet hours" checked={p.quietHours} onChange={(quietHours) => set({ quietHours })} />
          {p.quietHours &&
            [
              ["quietStart", "From"],
              ["quietEnd", "Until"],
            ].map(([id, label]) => (
              <SelectRow key={id} label={label} value={p[id]} onChange={(e) => set({ [id]: Number(e.target.value) })}>
                {hours}
              </SelectRow>
            ))}
        </Section>
      )}
      <Section title="Friends & party" hint="Applies in the app and as push alerts.">
        <ToggleRow
          label="Friend requests, battles & messages"
          checked={p.appFriends !== false && p.friendNotices !== false}
          onChange={(enabled) => set({ appFriends: enabled, friendNotices: enabled })}
        />
        <ToggleRow label="Party fully healed" checked={p.appHealing !== false} onChange={(appHealing) => set({ appHealing })} />
      </Section>
      <Section title="In-game notices">
        <ToggleRow label="In-Game Notifications" checked={p.inGameNotices} onChange={(inGameNotices) => set({ inGameNotices })} />
        {p.inGameNotices && (
          <>
            <ToggleRow label="General updates" checked={p.generalNotices} onChange={(checked) => set({ generalNotices: checked })} />
            <ToggleRow label="Level-up notices" checked={p.levelNotices} onChange={(checked) => set({ levelNotices: checked })} />
            <SelectRow label="Display duration" hint="How long they stay" value={p.noticeDuration} onChange={(e) => set({ noticeDuration: Number(e.target.value) })}>
              <option value={2000}>2s</option>
              <option value={4000}>4s</option>
              <option value={6000}>6s</option>
            </SelectRow>
          </>
        )}
      </Section>
    </>
  );
}

export function BattleSpeedSettings({ value, onChange }) {
  return (
    <SelectRow label="Battle speed" value={String(value)} onChange={(e) => onChange(Number(e.target.value))}>
      {BATTLE_SPEEDS.map((v) => (
        <option key={v} value={String(v)}>
          {v}x
        </option>
      ))}
    </SelectRow>
  );
}
export function BattleTextSettings({ value, onChange }) {
  return (
    <SelectRow label="Text speed" value={value} onChange={(e) => onChange(e.target.value)}>
      {TEXT_SPEEDS.map((v) => (
        <option key={v} value={v}>
          {v[0].toUpperCase() + v.slice(1)}
        </option>
      ))}
    </SelectRow>
  );
}

export const BATTLE_BORDERS = [
  ["cartridge", "Cartridge"],
  ["solid", "Solid"],
  ["double", "Double"],
  ["glow", "Glow"],
  ["neon", "Neon"],
  ["thick", "Thick"],
  ["rounded", "Rounded"],
  ["dashed", "Dashed"],
  ["dotted", "Dotted"],
  ["gradient", "Gradient"],
  ["pixel", "Pixel"],
  ["shadow", "Drop shadow"],
  ["ridge", "Ridge"],
  ["none", "None"],
];
export const BATTLE_BORDER_COLORS = [
  ["#3a7a5a", "Emerald"],
  ["#3d7fd0", "Ocean"],
  ["#8a5cd0", "Amethyst"],
  ["#e0803a", "Sunset"],
  ["#d04a4a", "Ruby"],
  ["#e0b83a", "Gold"],
  ["#e8e8e8", "Silver"],
  ["#2a2a2a", "Onyx"],
];
export function applyBattleBorder(p = gamePreferences()) {
  const r = document.documentElement;
  r.dataset.battleBorder = p.battleBorder;
  r.style.setProperty("--battle-border-color", p.battleBorderColor);
}
export function BattleBorderOptions() {
  const [p, set] = useGamePreferences();
  useEffect(() => applyBattleBorder(p), [p.battleBorder, p.battleBorderColor]);
  return (
    <Section title="Battle border">
      <div className="sx-preview">
        <div className="cartridge-viewport border-preview" aria-hidden="true">
          <span>Preview</span>
        </div>
      </div>
      <SelectRow label="Style" value={p.battleBorder} onChange={(e) => set({ battleBorder: e.target.value })}>
        {BATTLE_BORDERS.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectRow>
      <Row label="Color">
        <ColorSelect
          hideLabel
          label="Color"
          value={p.battleBorderColor}
          onChange={(color) => set({ battleBorderColor: color })}
          options={BATTLE_BORDER_COLORS.map(([c, name]) => [c, name, <span key={c} className="swatch" style={{ background: c }} />])}
        />
      </Row>
    </Section>
  );
}

export function SpriteStyleCard() {
  const [prefs, set] = useGamePreferences();
  return (
    <Section title="Pokémon art" hint="Match region uses Gen 4 art in Sinnoh and Gen 1–3 elsewhere.">
      <SelectRow label="Visual style" value={prefs.visualStyle} onChange={(e) => set({ visualStyle: e.target.value })}>
        <option value="region">Match region</option>
        <option value="gen3">Gen 1–3</option>
        <option value="gen4">Gen 4</option>
      </SelectRow>
    </Section>
  );
}
