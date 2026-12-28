import backgrounds from "./appearance-backgrounds.json" with { type: "json" };
import palettes from "./classic-icon-palettes.json" with { type: "json" };

export const classicIconPresets = {
  ...Object.fromEntries(
    Object.entries(palettes).map(([id, color]) => ["palette-" + id, color]),
  ),
  ...Object.fromEntries(
    backgrounds.map(([id, , color]) => ["background-" + id, color]),
  ),
};

// Explicit background overrides the palette, just as it does on every screen.
export function classicIconPreset(palette, background) {
  const override = "background-" + background;
  if (Object.hasOwn(classicIconPresets, override)) return override;
  const theme = "palette-" + palette;
  return Object.hasOwn(classicIconPresets, theme) ? theme : "palette-ocean";
}
