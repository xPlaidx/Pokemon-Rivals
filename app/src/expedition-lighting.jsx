import React, { useEffect, useState } from "react";
import { localHour } from "../shared/time-of-day.js";
import "./expedition-lighting.css";

function useLocalClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = setInterval(update, 15_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return now;
}

export function ExpeditionScenery({ areaId, player }) {
  const hour = localHour(useLocalClock(), player?.tzOffset);
  const phase = hour >= 5 && hour < 7 ? "dawn" : hour >= 7 && hour < 17 ? "day" : hour >= 17 && hour < 19 ? "dusk" : "night";
  return <>
    <img src={`${import.meta.env.BASE_URL}emerald/scenes/${areaId}.png`} alt="" data-route-light={phase} />
    <span className="expedition-light-chip">{phase}</span>
  </>;
}
