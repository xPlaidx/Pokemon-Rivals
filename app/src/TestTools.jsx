import React, { useState } from "react";
import { sendTestNotification } from "./app-notifications";
import { TIME_STEPS } from "../shared/test-tools.js";

// Simulated accounts only: shortcuts for things that normally take days or real play.
export default function TestTools({ busy, onRun, onCrash }) {
  const [msg, setMsg] = useState("");
  const [failed, setFailed] = useState(false);
  const go = async (action, body) => {
    const r = await onRun(action, body);
    setFailed(!!r?.error);
    setMsg(r?.error || r || "Done.");
  };
  const Btn = ({ children, action, body }) => (
    <button className="btn secondary" disabled={busy} onClick={() => go(action, body)}>
      {children}
    </button>
  );
  return (
    <div className="test-tools">
      <p className="muted">Shortcuts for Simulated accounts, so slow things can be tested without playing for days.</p>
      {msg && (
        <p className={`test-tools-msg${failed ? " failed" : ""}`} role={failed ? "alert" : "status"}>
          {failed ? "Did not work: " : ""}
          {msg}
        </p>
      )}
      <section className="panel test-group">
        <h2>Skip time</h2>
        <p className="muted">Moves every clock forward: incubating eggs, Day Care training and eggs, fainted Pokémon, Oak requests, idle expeditions.</p>
        <div className="test-buttons">
          {TIME_STEPS.map((h) => (
            <Btn key={h} action="skip-time" body={{ hours: h }}>
              {h >= 24 ? `+${h / 24} day${h > 24 ? "s" : ""}` : `+${h} hour${h > 1 ? "s" : ""}`}
            </Btn>
          ))}
        </div>
      </section>
      <section className="panel test-group">
        <h2>Eggs</h2>
        <div className="test-buttons">
          <Btn action="add-eggs">Add one egg of each rarity</Btn>
          <Btn action="hatch-now">Hatch incubating eggs now</Btn>
          <Btn action="hatch-shiny">Hatch them as shiny</Btn>
          <Btn action="daycare-egg">Make a Day Care egg now</Btn>
          <Btn action="add-hatches" body={{ n: 10 }}>Count 10 hatches (Egg Study)</Btn>
          <Btn action="add-hatches" body={{ n: 10, rare: true }}>Count 10 Rare hatches (Incubator Trials)</Btn>
        </div>
      </section>
      <section className="panel test-group">
        <h2>Pokémon and progress</h2>
        <div className="test-buttons">
          <Btn action="faint">Faint the lead Pokémon</Btn>
          <Btn action="badges">Earn all Gym badges</Btn>
        </div>
      </section>
      <section className="panel test-group">
        <h2>Regions</h2>
        <p className="muted">Later regions start locked. Beat a region's Champion and Professor Oak offers the next one.</p>
        <div className="test-buttons">
          <Btn action="beat-champion" body={{ region: "kanto" }}>Beat the Kanto Champion</Btn>
          <Btn action="beat-champion" body={{ region: "johto" }}>Beat the Johto Champion</Btn>
          <Btn action="beat-champion" body={{ region: "hoenn" }}>Beat the Hoenn Champion</Btn>
          <Btn action="beat-champion" body={{ region: "sinnoh" }}>Beat the Sinnoh Champion</Btn>
          <Btn action="unlock-regions">Unlock all regions</Btn>
          <Btn action="lock-regions">Lock the later regions again</Btn>
        </div>
      </section>
      <section className="panel test-group">
        <h2>App</h2>
        <div className="test-buttons">
          {[
            ["daycare", "Day Care egg"],
            ["egg", "Egg ready"],
            ["idle", "Idle expedition"],
          ].map(([kind, label]) => (
            <button
              key={kind}
              className="btn secondary"
              onClick={async () =>
                setMsg((await sendTestNotification(kind)) ? `A "${label}" notification arrives in about 8 seconds. Leave the app to see it.` : "Notifications only work in the iPhone app.")
              }
            >
              Test notification: {label}
            </button>
          ))}
          <button className="btn danger" onClick={onCrash}>
            Show the crash screen
          </button>
        </div>
      </section>
    </div>
  );
}
