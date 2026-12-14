import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

import { refreshedMotion, refreshedMotionReduced, subscribeToRefreshedMotion } from "./refreshed-motion";
import "./scene-motion.css";

const CLASSIC = { intro: 1650, fade: 450 };
const REFRESHED = { intro: 830, fade: 270 };

export default function OpeningAnimation({ ready, restoring }) {
  // Sample once: the intro never plays twice or switches styles mid-flight.
  const [timing] = useState(() => refreshedMotion() ? REFRESHED : CLASSIC);
  const [phase, setPhase] = useState(
    () => refreshedMotionReduced() || matchMedia("(prefers-reduced-motion: reduce)").matches ? "done" : "intro",
  );

  const still = phase === "done";
  const curtain = useRef(null);
  // Cover the app and any body-level popups, including keyboard focus. Keep
  // the same native modal through the fade, then release it before paint.
  useLayoutEffect(() => {
    if (still) return;
    const dialog = curtain.current;
    dialog.showModal();
    return () => dialog.close();
  }, [still]);

  useEffect(() => {
    if (phase === "done") return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const skip = () => { if (motion.matches || refreshedMotionReduced()) setPhase("done"); };
    skip();
    motion.addEventListener("change", skip);
    const unsubscribe = subscribeToRefreshedMotion(skip);
    return () => {
      unsubscribe();
      motion.removeEventListener("change", skip);
    };
  }, [phase]);
  useEffect(() => {
    if (phase === "intro") {
      const timer = setTimeout(() => setPhase("hold"), timing.intro);
      return () => clearTimeout(timer);
    }
    if (phase === "exit") {
      const timer = setTimeout(() => setPhase("done"), timing.fade);
      return () => clearTimeout(timer);
    }
  }, [phase, timing]);
  useEffect(() => {
    if (phase === "hold" && ready) setPhase("exit");
  }, [phase, ready]);

  // A skipped (or already finished) intro must not leave the player looking
  // at an empty screen while we restore their save. Don't replay it on retry.
  if (still && (ready || !restoring)) return null;
  const refreshed = !still && timing === REFRESHED;
  const content = refreshed ? (
    <>
      <div className="scene-emblem" aria-hidden="true"><i /></div>
      <strong>RIVALS</strong>
      <span>{phase === "hold" && !ready && restoring ? "Restoring your game…" : "THE ADVENTURE BEGINS"}</span>
    </>
  ) : (
    <>
      <img src={`${import.meta.env.BASE_URL}emerald/items/poke_ball.png`} alt="" />
      <strong>RIVALS</strong>
      <span>{still ? "Restoring your game…" : "THE ADVENTURE BEGINS"}</span>
    </>
  );
  return still ? (
    <div className="opening-status" data-phase={phase} role="status">{content}</div>
  ) : (
    <dialog ref={curtain} className={refreshed ? "opening-animation scene-opening" : "opening-animation"} aria-label="Opening Rivals"
      data-phase={phase} onCancel={event => event.preventDefault()}>
      {content}
    </dialog>
  );
}
