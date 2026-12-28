import React, { useEffect, useState } from "react";
import { Icon, TrainerPic } from "./art";
import { conventionVisitor, regionalActivityOf } from "../shared/regional-activities.js";
import { gameDay } from "../shared/reset-clock.js";
import { nextRegionalRefresh, regionalConditionsFor } from "../shared/regional-conditions.js";
import { useRefreshedMotion } from "./refreshed-motion";
import "./regional-condition-banner.css";

const APPEARANCE = {
  "heavy-rain": { label: "Heavy Rainfall", detail: "More Water-type Pokémon", action: "Explore" },
  thunderstorm: { label: "Thunderstorm", detail: "More Electric-type Pokémon", action: "Explore" },
  "bug-contest": { label: "Bug-Catching Contest", detail: "Catch a Bug Pokémon and get it scored", action: "Enter" },
  "trainer-convention": { label: "Trainer Convention", detail: "Challenge a visiting trainer", action: "Challenge" },
};

const TYPE_MARKS = {
  Water: "M12 2C9 6.6 5 10.4 5 15a7 7 0 0 0 14 0c0-4.6-4-8.4-7-13zm-4 13a4 4 0 0 0 3 3.9",
  Electric: "M13.5 2 5 13h6l-1 9 9-12h-6l.5-8z",
  Bug: "M8 10h8m-8 4h8m-4-5v10m-4-8v3a4 4 0 0 0 8 0v-3a4 4 0 0 0-8 0zm2-5L8 4m6 2 2-2M8 11 5 9m11 2 3-2M8 14l-4 1m12-1 4 1M9 17l-4 3m10-3 4 3",
};

function EventScene({ condition, motion }) {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="regional-condition-scene" aria-hidden="true" data-motion={motion || undefined}>
      <img className="regional-condition-landscape" src={`${base}emerald/scenes/${condition.areaId}.png`} alt=""
        onError={(e) => {
          if (e.currentTarget.dataset.fallback) { e.currentTarget.hidden = true; return; }
          e.currentTarget.dataset.fallback = "1";
          e.currentTarget.src = `${base}regions/${condition.region}.png`;
        }} />
      <div className="regional-condition-atmosphere" />
      {condition.kind === "trainer-convention" && (
        <svg className="regional-condition-pennants" width="170" height="48" viewBox="0 0 170 48" fill="none">
          <path d="M2 5Q79 41 166 2" stroke="currentColor" strokeWidth="2"/>
          <path d="M25 15l19 7-16 12z M54 24l20 3-13 15z M84 28l21-3-6 18z M115 22l21-6-5 18z M145 12l16-7-2 17z" fill="currentColor"/>
        </svg>
      )}
      {condition.kind === "heavy-rain" && <div className="regional-condition-raindrops" />}
      {condition.kind === "thunderstorm" && (
        <>
          <div className="regional-condition-strike-glow" />
          <svg className="regional-condition-strike" width="154" height="112" viewBox="0 0 154 112" fill="none">
            <path d="M132 0 110 21l7 8-34 16 9 7-35 27 8 3-30 26" pathLength="1" />
            <path d="m111 23-17 2-9 10-17 4m17 7-18 4-10 13-21 6m25 8-14 3-7 10" pathLength="1" />
          </svg>
        </>
      )}
    </div>
  );
}

function useRegionTime(player) {
  const [now, setNow] = useState(() => Date.now());
  const reset = nextRegionalRefresh(player, now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = setTimeout(refresh, Math.max(1, reset - Date.now() + 20));
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [reset]);
  return now;
}

export default function RegionalConditionBanners({ player, region, onEnter, disabled }) {
  const now = useRegionTime(player);
  const motion = useRefreshedMotion();
  return regionalConditionsFor(player, region, now).map(condition => (
    <ConditionBanner key={condition.id} {...{ condition, player, motion, onEnter, disabled }} />
  ));
}

function ConditionBanner({ condition, player, motion, onEnter, disabled }) {
  const style = APPEARANCE[condition.kind];
  if (!style) return null;
  const state = regionalActivityOf(player, condition.region, condition.kind);
  const visitor = conventionVisitor(condition);
  const typeMark = TYPE_MARKS[condition.type];
  const isActivity = condition.kind === "bug-contest" || condition.kind === "trainer-convention";
  const used = isActivity && (state?.id === condition.id || state?.day === gameDay(condition.endsAt - 1));
  const result = state?.id === condition.id ? state : null;
  const resultText = result?.status === "caught" ? `Score: ${result.score}${result.rank ? ` · ${result.rank}` : ""}`
    : result?.status === "won" ? "Visiting trainer defeated"
    : result?.status === "lost" ? "Challenge completed"
    : used ? "Today's entry used" : style.detail;
  return (
    <section className="panel regional-condition" data-condition={condition.kind} aria-label="Regional condition">
      <EventScene key={condition.id} condition={condition} motion={motion} />
      <span className="regional-condition-mark" aria-hidden="true">
        {visitor ? <TrainerPic pic={visitor.pic} size={40} /> : typeMark ? (
          <svg className="regional-condition-type" data-type={condition.type} viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d={typeMark} />
          </svg>
        ) : <Icon name="explore" size={23} />}
      </span>
      <div className="regional-condition-copy">
        <h2>{style.label}</h2>
        <p className="regional-condition-place">{condition.areaName}</p>
        <p className="regional-condition-detail">{resultText}</p>
      </div>
      <button type="button" className="btn secondary regional-condition-action" disabled={disabled || used}
        aria-label={used ? `${style.label} already entered` : `${style.action} ${style.label} at ${condition.areaName}`}
        onClick={() => onEnter?.(condition)}>
        {used ? "Entered" : style.action}{!used && <Icon name="chevron" size={15} />}
      </button>
    </section>
  );
}
