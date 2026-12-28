import React from "react";
import { Section, Row, ToggleRow } from "./settings-ui";
import { AUDIO_CHANNELS } from "./audio-mix.js";

function Volume({ label, value, set, disabled }) {
  return (
    <Row label={label}>
      <label className="sound-mix-row">
        <input type="range" min="0" max="100" step="5" value={value} aria-label={label} onChange={e => set(Number(e.target.value))} disabled={disabled}/>
        <output>{value}%</output>
      </label>
    </Row>
  );
}

export default function AdaptiveSoundSettings({ prefs, setPrefs, sound, uiSounds }) {
  return <>
    <Section title="Volume" className="sound-mixer" hint="Master caps the volume of every channel.">
      <Volume label="Master volume" value={prefs.maxVolume} set={maxVolume => setPrefs({ maxVolume })}/>
      {AUDIO_CHANNELS.map(([key, label]) => <Volume key={key} label={label} value={prefs[key]}
        set={value => setPrefs({ [key]: value })} disabled={key === "interfaceVolume" ? !uiSounds : !sound}/>)}
    </Section>
    <Section title="Adaptive audio" hint="Gym cues, Champion victories, and regional fanfares follow Battle audio.">
      <ToggleRow label="Low-HP music" hint="Adds a cue when your active Pokémon hits red HP" checked={prefs.lowHpMusic} onChange={lowHpMusic => setPrefs({ lowHpMusic })}/>
      <ToggleRow label="Route ambience" hint="Hear rain, surf, or cave sounds where they fit" checked={prefs.routeAmbience} onChange={routeAmbience => setPrefs({ routeAmbience })}/>
    </Section>
  </>;
}
