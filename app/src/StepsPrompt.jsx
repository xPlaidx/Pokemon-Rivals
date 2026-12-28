import React, { useState } from "react";
import { createPortal } from "react-dom";
import { disableSteps, enableSteps, markStepsAsked } from "./steps";

// Asked once, after an update, in the iPhone app only. "Turn on" starts iOS's own Motion & Fitness permission; if the player
// declines there (or says no here) step counting simply stays off and nothing more is said about it.
export default function StepsPrompt({ trainerId, onDone }) {
  const [busy, setBusy] = useState(false);
  const finish = () => {
    markStepsAsked();
    onDone();
  };
  async function turnOn() {
    setBusy(true);
    try {
      await enableSteps(trainerId);
    } catch {
      disableSteps(); // declined in iOS (or unavailable): off, quietly
    }
    finish();
  }
  return createPortal(
    <div className="catch-summary-backdrop">
      <div className="panel catch-summary steps-prompt" role="dialog" aria-modal="true" aria-labelledby="steps-title">
        <h2 id="steps-title">Walk to hatch eggs?</h2>
        <p>
          Every 1,000 steps you walk with an egg in an incubator saves it an hour of hatching, up to 20,000 steps a day.
        </p>
        <p className="muted small">
          Steps come from Apple Health, so a watch or fitness tracker that syncs to Health counts too. iOS will ask you to allow it. Pokemon Rivals only reads your step count, and it stays on your phone.
        </p>
        <div className="button-row">
          <button type="button" className="btn primary" disabled={busy} onClick={turnOn}>Turn on</button>
          <button type="button" className="btn secondary" disabled={busy} onClick={() => { disableSteps(); finish(); }}>No thanks</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
