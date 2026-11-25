// The two parts of every -/+ quantity control: buttons that repeat (faster and faster) while held, and a number you can
// tap to type the quantity you want.
import React, { useEffect, useRef, useState } from "react";

const FIRST_DELAY = 400;
const SLOW = 110;
const FAST = 40;

export function HoldButton({ onStep, disabled, children, className = "", ...props }) {
  const step = useRef(onStep);
  const off = useRef(disabled);
  const timer = useRef(null);
  const repeated = useRef(false);
  step.current = onStep;
  off.current = disabled;
  const stop = () => {
    clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  const run = (count) => {
    // A disabled button gets no pointerup, so the limit has to be checked here.
    if (off.current) return stop();
    repeated.current = true;
    step.current();
    timer.current = setTimeout(() => run(count + 1), Math.max(FAST, SLOW - count * 5));
  };
  return (
    <button
      {...props}
      type="button"
      className={`hold-button ${className}`.trim()}
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button) return;
        stop();
        repeated.current = false;
        timer.current = setTimeout(() => run(0), FIRST_DELAY);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        stop();
        // The click that ends a hold has already been counted.
        if (repeated.current) repeated.current = false;
        else step.current();
      }}
    >
      {children}
    </button>
  );
}

export function QuantityValue({ value, min = 1, max, onChange, onOverMax, label, prefix = "", disabled }) {
  const [text, setText] = useState(null); // null = not being typed into
  if (text === null)
    return (
      <button type="button" className="qty-value" aria-label={`${label}: ${value}. Tap to type a number.`} disabled={disabled} onClick={() => setText(String(value))}>
        <output aria-label={label}>
          {prefix}
          {value}
        </output>
      </button>
    );
  return (
    <input
      className="qty-input"
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      enterKeyHint="done"
      aria-label={label}
      autoFocus
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
        const typed = Number(digits);
        if (digits && typed > max) onOverMax?.();
        // Applied as you type, so a Buy button tapped straight away already has the number.
        if (digits && typed >= min) onChange(Math.min(max, typed));
        else if (min === 0 && !digits) onChange(0);
        setText(digits && typed > max ? String(max) : digits);
      }}
      onBlur={() => setText(null)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
      }}
    />
  );
}
