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

// ── Colors: choose the app's background color (the Color theme still sets the buttons and highlights) ─────────
export const COLOR_BACKGROUNDS = [
  ["navy", "Navy", "#12264a"],
  ["royal", "Royal blue", "#1a3a8f"],
  ["sky", "Ocean", "#0f4c75"],
  ["teal", "Teal", "#0c5252"],
  ["forest", "Forest", "#14472b"],
  ["olive", "Olive", "#454c12"],
  ["gold", "Mustard", "#5c4708"],
  ["rust", "Rust", "#6b3010"],
  ["brown", "Brown", "#46301c"],
  ["crimson", "Crimson", "#6b1522"],
  ["magenta", "Magenta", "#6b1a50"],
  ["purple", "Purple", "#3f1f7a"],
  ["indigo", "Indigo", "#262384"],
  ["slate", "Slate", "#2e3948"],
  ["charcoal", "Charcoal", "#1e1e22"],
  ["black", "Black", "#050506"],
];
export const COLOR_DEFAULTS = { bg: "palette" };
const COLOR_VARS = ["--bg", "--surface", "--sheet", "--well", "--text", "--muted", "--nav", "--accent", "--ink"];
const toRgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mixHex = (a, b, t) =>
  "#" +
  toRgb(a)
    .map((v, i) => Math.round(v + (toRgb(b)[i] - v) * t).toString(16).padStart(2, "0"))
    .join("");
// ---- Contrast guarantees (WCAG) ------------------------------------------------------------------------------------
const lum = (hex) => {
  const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const [r, g, b] = toRgb(hex);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
export const contrastRatio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
// Any "rgb(...)" / "#rrggbb" colour as #rrggbb ("" if it cannot be read).
const asHex = (c) => {
  c = String(c || "").trim();
  if (/^#[0-9a-f]{6}/i.test(c)) return c.slice(0, 7).toLowerCase();
  const m = c.match(/[\d.]+/g);
  return m && m.length >= 3 ? "#" + m.slice(0, 3).map((v) => Math.round(Number(v)).toString(16).padStart(2, "0")).join("") : "";
};
// Whatever palette and background are active, secondary text (4.5:1) and the accent (3:1) stay readable on every
// surface, and the text on accent buttons (4.5:1) does too. Only values that fail are changed.
export function ensureContrast(root = document.documentElement) {
  // Resolve each variable through a real element so hsl(), rgb() and hex palettes all read the same way.
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none";
  root.appendChild(probe);
  const get = (k) => {
    probe.style.color = "";
    probe.style.color = `var(${k})`;
    return asHex(getComputedStyle(probe).color);
  };
  const surfaces = ["--bg", "--surface", "--sheet", "--well"].map(get).filter(Boolean),
    text = get("--text"),
    light = root.dataset.theme === "light";
  if (!surfaces.length || !text) return void probe.remove();
  const worst = (color, list = surfaces) => Math.min(...list.map((s) => contrastRatio(color, s)));
  let muted = get("--muted");
  if (muted && worst(muted) < 4.5) {
    for (let t = 0.05; t <= 1.0001 && worst(muted) < 4.6; t += 0.05) muted = mixHex(get("--muted"), text, t);
    root.style.setProperty("--muted", muted);
  }
  let accent = get("--accent");
  const base = ["--bg", "--surface", "--well"].map(get).filter(Boolean);
  if (accent && base.length && worst(accent, base) < 3.2) {
    for (let t = 0.05; t <= 1.0001 && worst(accent, base) < 3.2; t += 0.05) accent = mixHex(get("--accent"), light ? "#000000" : "#ffffff", t);
    root.style.setProperty("--accent", accent);
  }
  const ink = get("--ink");
  if (accent && (!ink || contrastRatio(ink, accent) < 4.5)) {
    const pick = contrastRatio("#0d0f14", accent) >= contrastRatio("#ffffff", accent) ? "#0d0f14" : "#ffffff";
    root.style.setProperty("--ink", pick);
  }
  probe.remove();
}
export function readColors() {
  try {
    const saved = JSON.parse(localStorage.getItem("rivals.colors") || "null");
    return { bg: COLOR_BACKGROUNDS.some((b) => b[0] === saved?.bg) ? saved.bg : "palette" };
  } catch {
    return { ...COLOR_DEFAULTS };
  }
}
// Sets the background and the card, text and nav colors that go with it. "palette" overrides nothing.
export function applyColors(c, root = document.documentElement) {
  for (const k of COLOR_VARS) root.style.removeProperty(k);
  for (const k of ["sections", "typetint", "contrast", "page"]) delete root.dataset[k];
  const choice = COLOR_BACKGROUNDS.find((b) => b[0] === c.bg)?.[2];
  if (!choice) return ensureContrast(root);
  const set = (k, v) => root.style.setProperty(k, v);
  if (root.dataset.theme !== "light") {
    set("--bg", choice);
    set("--text", mixHex(choice, "#ffffff", 0.93));
    set("--muted", mixHex(mixHex(choice, "#ffffff", 0.93), choice, 0.38));
    set("--nav", choice + "ed");
    set("--surface", mixHex(choice, "#ffffff", 0.11));
    set("--sheet", mixHex(choice, "#ffffff", 0.077));
    set("--well", mixHex(choice, "#ffffff", 0.18));
  } else {
    const bg = mixHex(choice, "#ffffff", 0.93);
    set("--bg", bg);
    set("--text", mixHex(choice, "#000000", 0.15));
    set("--muted", mixHex(mixHex(choice, "#000000", 0.15), "#ffffff", 0.4));
    set("--nav", mixHex(bg, "#ffffff", 0.5) + "ed");
    set("--surface", mixHex(bg, "#000000", 0.04));
    set("--sheet", mixHex(bg, "#ffffff", 0.5));
    set("--well", mixHex(bg, "#000000", 0.07));
  }
  ensureContrast(root);
}
export function useColors() {
  const [colors, setColors] = useState(readColors);
  useEffect(() => {
    const run = () => applyColors(colors);
    run();
    try {
      localStorage.setItem("rivals.colors", JSON.stringify(colors));
    } catch {}
    // The Color theme and Light/Dark can change under us: recompute.
    const watch = new MutationObserver(run);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-palette", "data-theme"] });
    return () => watch.disconnect();
  }, [colors]);
  return [colors, setColors];
}
export function ColorOptions({ colors, onChange }) {
  return (
    <section className="panel color-options settings-card color-card">
      <div className="card-title-row">
        <h2>Background color</h2>
        <ColorSelect
          hideLabel
          label="Background color"
          value={colors.bg}
          onChange={(bg) => onChange({ bg })}
          options={[
            ["palette", "Theme", <span key="palette" className="swatch swatch-theme" />],
            ...COLOR_BACKGROUNDS.map(([id, name, hex]) => [id, name, <span key={id} className="swatch" style={{ background: hex }} />]),
          ]}
        />
      </div>
    </section>
  );
}
