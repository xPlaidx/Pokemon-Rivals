import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ColorSelect } from "./ui";
export function useLiquidGlass() {
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem("rivals.liquidGlass") !== "off";
    } catch {
      return true;
    }
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.glass = enabled ? "on" : "off";
    try {
      localStorage.setItem("rivals.liquidGlass", enabled ? "on" : "off");
    } catch {}
  }, [enabled]);
  return [enabled, setEnabled];
}
export function useAppearance() {
  const [mode, setMode] = useState(() => {
    try {
      return localStorage.getItem("rivals.appearance") || "system";
    } catch {
      return "system";
    }
  });
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      document.documentElement.dataset.theme =
        mode === "system" ? (media.matches ? "dark" : "light") : mode;
    };
    update();
    media.addEventListener("change", update);
    try {
      localStorage.setItem("rivals.appearance", mode);
    } catch {}
    return () => media.removeEventListener("change", update);
  }, [mode]);
  return [mode, setMode];
}
export function Appearance({ mode, onChange }) {
  return (
    <section className="appearance panel">
      <h2>Appearance</h2>
      <p>Choose a look, or follow your device.</p>
      <div className="segmented" role="group" aria-label="Appearance">
        {["system", "light", "dark"].map((value) => (
          <button
            key={value}
            aria-pressed={mode === value}
            className={mode === value ? "active" : ""}
            onClick={() => onChange(value)}
          >
            {value[0].toUpperCase() + value.slice(1)}
          </button>
        ))}
      </div>
    </section>
  );
}
export function SheetHandle({ onClose }) {
  const state = useRef({ x: 0, v: 0, raf: 0 }),
    drag = useRef();
  useEffect(() => () => cancelAnimationFrame(state.current.raf), []);
  function settle(panel, target, close = false) {
    const s = state.current;
    cancelAnimationFrame(s.raf);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      panel.style.transform = "";
      s.x = 0;
      s.v = 0;
      if (close) onClose();
      return;
    }
    let last = performance.now();
    const frame = (now) => {
      let dt = Math.min((now - last) / 1000, 0.032);
      last = now;
      while (dt > 0) {
        const h = Math.min(dt, 1 / 120);
        s.v += (-440 * (s.x - target) - 42 * s.v) * h;
        s.x += s.v * h;
        dt -= h;
      }
      panel.style.transform = `translateY(${s.x}px)`;
      if (Math.abs(s.x - target) > 0.2 || Math.abs(s.v) > 0.3)
        s.raf = requestAnimationFrame(frame);
      else {
        panel.style.transform = "";
        s.x = 0;
        s.v = 0;
        if (close) onClose();
      }
    };
    s.raf = requestAnimationFrame(frame);
  }
  return (
    <button
      className="sheet-handle storage-sheet-handle"
      aria-label="Dismiss Pokémon details"
      onClick={() => {
        if (!drag.current?.moved) onClose();
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        cancelAnimationFrame(state.current.raf);
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {
          start: e.clientY,
          x: state.current.x,
          last: e.clientY,
          time: e.timeStamp,
          moved: false,
        };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const s = state.current;
        let y = d.x + e.clientY - d.start;
        if (y < 0) y *= 0.15;
        const dt = e.timeStamp - d.time;
        if (dt > 0) s.v = ((e.clientY - d.last) / dt) * 1000;
        d.time = e.timeStamp;
        d.last = e.clientY;
        d.moved ||= Math.abs(e.clientY - d.start) > 8;
        s.x = y;
        e.currentTarget.closest(".pokemon-detail").style.transform =
          `translateY(${y}px)`;
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        if (!d) return;
        if (e.timeStamp - d.time > 100) state.current.v = 0;
        const panel = e.currentTarget.closest(".pokemon-detail");
        const close = state.current.x + state.current.v * 0.099 > 100;
        settle(panel, close ? panel.offsetHeight + 110 : 0, close);
        setTimeout(() => {
          drag.current = null;
        }, 0);
      }}
      onPointerCancel={(e) => {
        drag.current = null;
        settle(e.currentTarget.closest(".pokemon-detail"), 0);
      }}
    >
      <span />
    </button>
  );
}

export const PALETTES = [
  "emerald",
  "ocean",
  "amethyst",
  "sunset",
  "ruby",
  "rose",
  "amber",
  "mint",
  "slate",
  "midnight",
];
export function usePalette() {
  const [palette, setPalette] = useState(() => {
    try {
      return PALETTES.includes(localStorage.getItem("rivals.palette"))
        ? localStorage.getItem("rivals.palette")
        : "ocean";
    } catch {
      return "ocean";
    }
  });
  useEffect(() => {
    document.documentElement.dataset.palette = palette;
    try {
      localStorage.setItem("rivals.palette", palette);
    } catch {}
  }, [palette]);
  return [palette, setPalette];
}
export function PaletteOptions({ value, onChange }) {
  return (
    <section className="panel palette-options settings-card color-card">
      <div className="card-title-row">
        <h2>Color theme</h2>
      <ColorSelect
        hideLabel
        label="Color theme"
        value={value}
        onChange={onChange}
        options={PALETTES.map((p) => [
          p,
          p[0].toUpperCase() + p.slice(1),
          <span key={p} className={`swatch swatch-${p}`} />,
        ])}
      />
      </div>
    </section>
  );
}

export const TINTS = [
  "default",
  "jade",
  "sky",
  "lilac",
  "coral",
  "gold",
  "rose",
];
export function useTint() {
  const [tint, setTint] = useState(() => {
    try {
      return TINTS.includes(localStorage.getItem("rivals.tint"))
        ? localStorage.getItem("rivals.tint")
        : "default";
    } catch {
      return "default";
    }
  });
  useEffect(() => {
    document.documentElement.dataset.tint = tint;
    try {
      localStorage.setItem("rivals.tint", tint);
    } catch {}
  }, [tint]);
  return [tint, setTint];
}
export function TintOptions({ value, onChange }) {
  return (
    <section className="panel tint-options settings-card color-card">
      <div className="card-title-row">
        <h2>Symbol tint</h2>
      <ColorSelect
        hideLabel
        label="Symbol tint"
        value={value}
        onChange={onChange}
        options={TINTS.map((t) => [
          t,
          t[0].toUpperCase() + t.slice(1),
          <span key={t} className={`tint-swatch tint-${t}`} />,
        ])}
      />
      </div>
    </section>
  );
}
