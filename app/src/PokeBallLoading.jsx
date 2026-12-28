import React, { useEffect, useState, useSyncExternalStore } from "react";
import { deviceMotionPreference } from "./motion";
import "./pokeball-loading.css";

export const LOADING_DELAY_MS = 350;

export function useDelayedLoading(pending) {
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    if (!pending) {
      setElapsed(false);
      return;
    }
    const timeout = setTimeout(() => setElapsed(true), LOADING_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [pending]);
  // Removing the indicator never waits for an effect or an animation to finish.
  return pending && elapsed;
}

// Honor the device setting even if the older battle-animation override is on.
const systemMotion = deviceMotionPreference();
const motionSnapshot = () => systemMotion?.matches ?? true;
const subscribeMotion = (refresh) => {
  systemMotion?.addEventListener("change", refresh);
  return () => systemMotion?.removeEventListener("change", refresh);
};

export default function PokeBallLoading({ label, announce = true }) {
  const still = useSyncExternalStore(subscribeMotion, motionSnapshot, () => true);
  return (
    <div className="pokeball-loading" data-still={still} role={announce ? "status" : undefined}>
      <img src={`${import.meta.env.BASE_URL}emerald/items/poke_ball.png`} width="38" height="38" alt="" />
      <strong>{label}</strong>
    </div>
  );
}
