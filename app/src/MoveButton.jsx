import { MoveCategoryNote } from "./MoveCategory";
import descriptions from "./move-descriptions.json";
import MoveCategory from "./MoveCategory";
import React, { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { catalog } from "../shared/game-data.js";
import { SwipePage, BackButton } from "./ui";
import { battleMoveStats } from "./battle-move-stats.js";
import "./battle-move-stats.css";
// A long one-word move name breaks at its natural join (Thunder-bolt) instead of anywhere, by marking where it may split.
const NAME_PARTS = ["thunder", "flame", "solar", "razor", "poison", "shadow", "double", "hyper", "mega", "body", "giga", "water", "mud", "rock", "sand", "leech", "light", "quick", "sword", "belly", "brick", "cross", "dynamic", "aerial", "bullet", "bubble", "dream", "extreme", "faint", "fury", "heat", "leaf", "mean", "mirror", "night", "psycho", "rolling", "sacred", "shock", "skull", "sleep", "sludge", "smoke", "sweet", "swift", "tail", "teeter", "vital", "wing", "whirl", "sheer", "spike", "metal", "magic", "lock", "lovely", "iron", "focus", "false", "icy", "fire", "ice", "aqua", "blast", "dragon", "hydro", "rapid", "seed", "fake", "pound", "ancient", "will", "mach", "sand", "gunk", "baby", "wake", "drill"].sort((a, b) => b.length - a.length);
export function breakName(name) {
  if (typeof name !== "string" || name.includes(" ") || name.length < 9) return name;
  const lower = name.toLowerCase();
  const part = NAME_PARTS.find((p) => lower.startsWith(p) && name.length - p.length >= 3);
  return part ? `${name.slice(0, part.length)}\u00AD${name.slice(part.length)}` : name;
}
export default function MoveButton({
  move: m,
  disabled,
  unavailable = false,
  onUse,
}) {
  const [info, setInfo] = useState(false),
    timer = useRef(),
    held = useRef(false),
    start = useRef(),
    swallowUntil = useRef(0),
    touchClickUntil = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!info) return;
    const released = () => {
      swallowUntil.current = performance.now() + 300;
    };
    const escape = (e) => {
      if (e.key === "Escape") setInfo(false);
    };
    document.addEventListener("pointerup", released, {
      once: true,
      capture: true,
    });
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerup", released, true);
      document.removeEventListener("keydown", escape);
    };
  }, [info]);
  const data =
    catalog.moves[m.id] ||
    (m.id === "struggle"
      ? {
          name: "Struggle",
          type: "Normal",
          category: "Physical",
          power: 50,
          accuracy: true,
        }
      : {
          name: m.move,
          type: "Normal",
          category: "Status",
          power: 0,
          accuracy: true,
        });
  const stats = battleMoveStats({ ...data, id: m.id });
  const displayName = breakName(m.move);
  const longWord = typeof displayName === "string" && !/[\s\u00ad-]/.test(displayName) && displayName.length >= 10 ? (displayName.length >= 13 ? "very" : "long") : undefined;
  const clear = () => clearTimeout(timer.current);
  const inspect = () => {
    held.current = true;
    swallowUntil.current = performance.now() + 300;
    setInfo(true);
  };
  const begin = (point, time) => {
    clear();
    held.current = false;
    start.current = { x: point.clientX, y: point.clientY, time, moved: false };
    timer.current = setTimeout(inspect, 400);
  };
  const move = (point) => {
    const origin = start.current;
    if (
      origin &&
      Math.hypot(point.clientX - origin.x, point.clientY - origin.y) > 10
    ) {
      origin.moved = true;
      clear();
    }
  };
  const end = (time) => {
    clear();
    const origin = start.current;
    if (origin && !origin.moved && time - origin.time >= 400) inspect();
    start.current = null;
  };
  return (
    <>
      <button
        className="btn secondary battle-move"
        data-gesture-lock
        disabled={disabled}
        aria-disabled={disabled || unavailable}
        aria-label={`${m.move} PP ${m.pp} / ${m.maxpp}; Power: ${stats.powerDetail}; Accuracy: ${stats.accuracyDetail}`}
        onTouchStart={(e) => {
          if (e.touches.length === 1) begin(e.touches[0], e.timeStamp);
        }}
        onTouchMove={(e) => {
          if (e.touches[0]) move(e.touches[0]);
        }}
        onTouchEnd={(e) => {
          const origin = start.current;
          end(e.timeStamp);
          // Use the release directly instead of waiting for iOS's synthesized click.
          touchClickUntil.current = performance.now() + 700;
          if (origin && !origin.moved && !held.current && !disabled && !unavailable) onUse();
        }}
        onTouchCancel={() => {
          clear();
          start.current = null;
          touchClickUntil.current = performance.now() + 700;
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== "touch") begin(e, e.timeStamp);
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== "touch") move(e);
        }}
        onPointerUp={(e) => {
          if (e.pointerType !== "touch") end(e.timeStamp);
        }}
        onPointerCancel={(e) => {
          if (e.pointerType !== "touch") {
            clear();
            start.current = null;
          }
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== "touch") clear();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          clear();
          inspect();
        }}
        onClick={(e) => {
          if (e.detail !== 0 && performance.now() < touchClickUntil.current) return;
          e.currentTarget.blur();
          clear();
          if (!held.current && !unavailable) onUse();
          held.current = false;
        }}
      >
        <span className="battle-move-name">
          <strong data-unbroken-word={longWord}>{displayName}</strong>
          <MoveCategory category={data.category} size={16} />
        </span>
        <span className="battle-move-meta">
          <span className={`type ${data.type.toLowerCase()}`}>{data.type}</span>
          <small>
            PP {m.pp}/{m.maxpp}
          </small>
        </span>
        <span className="battle-move-figures" aria-hidden="true">
          <span>PWR <b>{stats.power}</b></span>
          <span>ACC <b>{stats.accuracy}</b></span>
        </span>
      </button>
      {info &&
        createPortal(
          <div
            className="move-info-backdrop"
            onClick={() => {
              if (performance.now() > swallowUntil.current) setInfo(false);
            }}
          >
            <SwipePage
              back={() => setInfo(false)}
              className="panel move-info"
              role="dialog"
              aria-modal="true"
              aria-label={`${data.name} move details`}
              onClick={(e) => e.stopPropagation()}
            >
              <BackButton
                label="Close move details"
                onClick={() => setInfo(false)}
              />
              <h2>{data.name}</h2>
              <span className={`type ${data.type.toLowerCase()}`}>
                {data.type}
              </span>
              {(descriptions[data.id] || data.category === "Status") && (
                <p className="move-info-text">{descriptions[data.id] || "Changes how the battle goes; it does no damage."}</p>
              )}
              <MoveCategoryNote move={data} />
              <dl className="values-facts">
                {[
                  ["Category", data.category],
                  ["Power", stats.powerDetail],
                  ["Accuracy", stats.accuracyDetail],
                  ["PP", `${m.pp} / ${m.maxpp}`],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </SwipePage>
          </div>,
          document.body,
        )}
    </>
  );
}
