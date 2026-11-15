import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ColorSelect } from "./ui";
import { SettingSwitch } from "./game-preferences";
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

// ── Colors: background and button color chosen separately, card contrast, section colors, type tints ──────────
export const COLOR_BACKGROUNDS = [
  ["navy", "Navy", "#0f1b2d"],
  ["forest", "Forest", "#101b17"],
  ["plum", "Plum", "#1d1530"],
  ["charcoal", "Charcoal", "#121214"],
  ["teal", "Deep teal", "#0b2229"],
  ["wine", "Wine", "#261319"],
];
export const COLOR_BUTTONS = [
  ["sky", "Sky", "#8fc8ff"],
  ["lime", "Lime", "#d3f27a"],
  ["coral", "Coral", "#ff8a6b"],
  ["gold", "Gold", "#ffcb4d"],
  ["violet", "Violet", "#b69bff"],
  ["mint", "Mint", "#5fe0b0"],
  ["pink", "Pink", "#ff8fc0"],
];
export const CONTRASTS = [
  ["standard", "Standard"],
  ["strong", "Strong"],
  ["bold", "Bold"],
];
// "palette" follows the Color theme. Defaults match the look before these options existed, except the two extras.
export const COLOR_DEFAULTS = { bg: "palette", btn: "palette", contrast: "standard", sections: true, types: true };
export const COLOR_PREVIOUS = { bg: "palette", btn: "palette", contrast: "standard", sections: false, types: false };
const COLOR_VARS = ["--bg", "--surface", "--sheet", "--well", "--accent", "--ink", "--text", "--muted", "--nav"];
const toRgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mixHex = (a, b, t) =>
  "#" +
  toRgb(a)
    .map((v, i) => Math.round(v + (toRgb(b)[i] - v) * t).toString(16).padStart(2, "0"))
    .join("");
export function readColors() {
  try {
    const saved = JSON.parse(localStorage.getItem("rivals.colors") || "null");
    return { ...COLOR_DEFAULTS, ...(saved || {}) };
  } catch {
    return { ...COLOR_DEFAULTS };
  }
}
// Works out the page's background, card, button and text colors from the choices and sets them on the root.
// With every choice left on "palette" and "standard", nothing is overridden: the Color theme shows exactly as before.
export function applyColors(c, root = document.documentElement) {
  for (const k of COLOR_VARS) root.style.removeProperty(k);
  root.dataset.sections = c.sections ? "on" : "off";
  root.dataset.typetint = c.types ? "on" : "off";
  root.dataset.contrast = c.contrast;
  if (c.bg === "palette" && c.btn === "palette" && c.contrast === "standard") return;
  const dark = root.dataset.theme !== "light",
    cs = getComputedStyle(root),
    base = (name) => cs.getPropertyValue(name).trim().slice(0, 7);
  const bgChoice = COLOR_BACKGROUNDS.find((b) => b[0] === c.bg)?.[2],
    btnChoice = COLOR_BUTTONS.find((b) => b[0] === c.btn)?.[2];
  const set = (k, v) => root.style.setProperty(k, v);
  if (bgChoice || c.contrast !== "standard") {
    const lift = { standard: 0.11, strong: 0.16, bold: 0.22 }[c.contrast];
    if (dark) {
      const bg = bgChoice || base("--bg");
      if (bgChoice) {
        set("--bg", bg);
        set("--text", mixHex(bg, "#ffffff", 0.93));
        set("--muted", mixHex(mixHex(bg, "#ffffff", 0.93), bg, 0.38));
        set("--nav", bg + "ed");
      }
      set("--surface", mixHex(bg, "#ffffff", lift));
      set("--sheet", mixHex(bg, "#ffffff", lift * 0.7));
      set("--well", mixHex(bg, "#ffffff", lift + 0.07));
    } else {
      const col = bgChoice || base("--bg");
      const bg = bgChoice ? mixHex(col, "#ffffff", 0.93) : col,
        depth = { standard: 0.01, strong: 0.035, bold: 0.06 }[c.contrast];
      if (bgChoice) {
        set("--bg", bg);
        set("--text", mixHex(col, "#000000", 0.15));
        set("--muted", mixHex(mixHex(col, "#000000", 0.15), "#ffffff", 0.4));
        set("--nav", mixHex(bg, "#ffffff", 0.5) + "ed");
      }
      set("--surface", mixHex(bg, "#000000", depth + 0.03));
      set("--sheet", mixHex(bg, "#ffffff", 0.5));
      set("--well", mixHex(bg, "#000000", depth + 0.06));
    }
  }
  if (btnChoice) {
    if (dark) {
      set("--accent", btnChoice);
      set("--ink", mixHex(bgChoice || base("--bg"), "#000000", 0.55));
    } else {
      set("--accent", mixHex(btnChoice, "#000000", 0.5));
      set("--ink", "#fbfdff");
    }
  }
}
export function useColors() {
  const [colors, setColors] = useState(readColors);
  useEffect(() => {
    const run = () => applyColors(colors);
    run();
    try {
      localStorage.setItem("rivals.colors", JSON.stringify(colors));
    } catch {}
    // The Color theme and Light/Dark can change under us: recompute from the new palette.
    const watch = new MutationObserver(run);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-palette", "data-theme"] });
    return () => watch.disconnect();
  }, [colors]);
  return [colors, setColors];
}
export function ColorOptions({ colors, onChange }) {
  const set = (patch) => onChange({ ...colors, ...patch });
  const swatches = (list, key, label) => (
    <div className="color-swatches" role="radiogroup" aria-label={label}>
      <button
        type="button"
        role="radio"
        aria-checked={colors[key] === "palette"}
        className={`color-swatch color-swatch-theme${colors[key] === "palette" ? " active" : ""}`}
        onClick={() => set({ [key]: "palette" })}
      >
        Theme
      </button>
      {list.map(([id, name, hex]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={colors[key] === id}
          aria-label={name}
          title={name}
          className={`color-swatch${colors[key] === id ? " active" : ""}`}
          style={{ background: hex }}
          onClick={() => set({ [key]: id })}
        />
      ))}
    </div>
  );
  const isPrevious = Object.keys(COLOR_PREVIOUS).every((k) => colors[k] === COLOR_PREVIOUS[k]);
  return (
    <section className="panel settings-card color-options">
      <h2>Colors</h2>
      <p className="muted">Mix a background with any button color. Pick Theme to follow your Color theme.</p>
      <span className="eyebrow">BACKGROUND</span>
      {swatches(COLOR_BACKGROUNDS, "bg", "Background color")}
      <span className="eyebrow">BUTTONS AND HIGHLIGHTS</span>
      {swatches(COLOR_BUTTONS, "btn", "Button color")}
      <span className="eyebrow">CARD CONTRAST</span>
      <div className="segmented" role="group" aria-label="Card contrast">
        {CONTRASTS.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={colors.contrast === id} className={colors.contrast === id ? "active" : ""} onClick={() => set({ contrast: id })}>
            {name}
          </button>
        ))}
      </div>
      <div className="card-toggle-head">
        <h3>Color by section</h3>
        <SettingSwitch hideLabel label="Color by section" checked={colors.sections} onChange={(sections) => set({ sections })} />
      </div>
      <p className="small muted">Pokémon, Pokédex, Expeditions, Battles and Research each get their own color.</p>
      <div className="card-toggle-head">
        <h3>Pokémon type tints</h3>
        <SettingSwitch hideLabel label="Pokémon type tints" checked={colors.types} onChange={(types) => set({ types })} />
      </div>
      <p className="small muted">Pokémon cards pick up a soft tint from their type.</p>
      <button type="button" className="btn ghost" disabled={isPrevious} onClick={() => onChange({ ...COLOR_PREVIOUS })}>
        Restore the previous look
      </button>
    </section>
  );
}
