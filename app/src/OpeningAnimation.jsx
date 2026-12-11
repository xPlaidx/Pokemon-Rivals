import React, { useEffect, useState } from "react";

const INTRO_MS = 1650;
const FADE_MS = 450;

export default function OpeningAnimation({ ready }) {
  const [phase, setPhase] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches ? "done" : "intro",
  );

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

  return (
    phase !== "done" && (
      <div className="opening-animation" data-phase={phase} aria-hidden="true">
        <img
          src={`${import.meta.env.BASE_URL}emerald/items/poke_ball.png`}
          alt=""
        />
        <strong>RIVALS</strong>
        <span>THE ADVENTURE BEGINS</span>
      </div>
    )
  );
}
