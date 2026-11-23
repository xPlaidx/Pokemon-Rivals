import React, { useState } from "react";
import { DAILY_STEP_CAP, STEPS_PER_HOUR } from "../shared/egg-steps.js";
import { disableSteps, enableSteps, markStepsAsked, stepsAvailable, stepsEnabled } from "./steps";

// Settings > Walk to hatch: the way back to the one-time steps question. Hidden outside the iPhone app, where there is no step counter.
export default function WalkToHatch({ player: p }) {
  const [on, setOn] = useState(stepsEnabled);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  if (!stepsAvailable()) return null;
  const steps = p.eggs?.steps || {};
  const today = steps.day === new Date().toISOString().slice(0, 10) ? steps.today || 0 : 0;
  const hours = Math.round(((steps.savedMs || 0) / 3600000) * 10) / 10;
  async function toggle() {
    setMessage("");
    markStepsAsked(); // choosing here settles the one-time question too
    if (on) {
      disableSteps();
      setOn(false);
      return;
    }
    setBusy(true);
    try {
      await enableSteps(p.trainerId);
      setOn(true);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel walk-to-hatch" aria-label="Walk to hatch">
      <div>
        <strong>Walk to hatch</strong>
        <p className="muted small">
          Every {STEPS_PER_HOUR.toLocaleString()} steps you walk with an egg in an incubator saves it an hour of hatching, up to{" "}
          {DAILY_STEP_CAP.toLocaleString()} steps a day. Steps come from Apple Health, so a watch or tracker that syncs to Health counts too. Only your step count is read, and it stays on your phone.
        </p>
        {on && (
          <p className="small" role="status">
            Today: {today.toLocaleString()} / {DAILY_STEP_CAP.toLocaleString()} steps{hours > 0 ? ` · ${hours} h saved so far` : ""}
          </p>
        )}
        {message && <p className="battle-action-error" role="alert">{message}</p>}
      </div>
      <button type="button" className={`btn ${on ? "secondary" : "primary"}`} disabled={busy} onClick={toggle}>
        {on ? "Turn off" : "Turn on"}
      </button>
    </section>
  );
}
