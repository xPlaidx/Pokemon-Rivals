import React, { useEffect, useState } from "react";

const INTRO_MS = 1650;
const FADE_MS = 450;

export default function OpeningAnimation({ ready, restoring }) {
  const [phase, setPhase] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches ? "done" : "intro",
  );

  useEffect(() => {
    if (phase === "done") return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const skip = () => { if (motion.matches) setPhase("done"); };
    skip();
    motion.addEventListener("change", skip);
    return () => motion.removeEventListener("change", skip);
  }, [phase]);
  useEffect(() => {
    if (phase === "intro") {
      const timer = setTimeout(() => setPhase("hold"), INTRO_MS);
      return () => clearTimeout(timer);
    }
    if (phase === "exit") {
      const timer = setTimeout(() => setPhase("done"), FADE_MS);
      return () => clearTimeout(timer);
    }
  }, [phase]);
  useEffect(() => {
    if (phase === "hold" && ready) setPhase("exit");
  }, [phase, ready]);

  // A skipped (or already finished) intro must not leave the player looking
  // at an empty screen while we restore their save. Don't replay it on retry.
  const still = phase === "done";
  if (still && (ready || !restoring)) return null;
  return (
    <div className={still ? "opening-status" : "opening-animation"} data-phase={phase}
      role={still ? "status" : undefined} aria-hidden={still ? undefined : true}>
      <img src={`${import.meta.env.BASE_URL}emerald/items/poke_ball.png`} alt="" />
      <strong>RIVALS</strong>
      <span>{still ? "Restoring your game…" : "THE ADVENTURE BEGINS"}</span>
    </div>
  );
}
